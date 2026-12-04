"""MongoDB-backed authentication and session management for CrEdEnCe."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import os
from pathlib import Path
import re
import secrets
import sqlite3

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import HTTPException, status
from pymongo.errors import DuplicateKeyError, PyMongoError

from backend.database import get_db, init_mongodb, log_audit_event


PROJECT_ROOT = Path(__file__).resolve().parent.parent
LEGACY_SQLITE_DB = PROJECT_ROOT / "data" / "credence_auth.db"
SESSION_TTL_HOURS = 24
_SERVER_SECRET = os.environ.get("CREDENCE_AUTH_SECRET", "credence-local-dev-secret-key")
_EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _migrate_legacy_sqlite_users() -> None:
    """One-time safe copy of any existing SQLite users into MongoDB."""
    if not LEGACY_SQLITE_DB.exists():
        return
    try:
        db = get_db()
        with sqlite3.connect(LEGACY_SQLITE_DB) as conn:
            conn.row_factory = sqlite3.Row
            rows = conn.execute(
                "SELECT full_name, email, role, password_hash, password_salt, created_at_utc FROM users"
            ).fetchall()
            for r in rows:
                try:
                    db.users.insert_one(
                        {
                            "full_name": r["full_name"],
                            "email": r["email"].strip().lower(),
                            "role": r["role"],
                            "password_hash": r["password_hash"],
                            "password_salt": r["password_salt"],
                            "created_at_utc": datetime.fromisoformat(r["created_at_utc"]),
                        }
                    )
                except DuplicateKeyError:
                    pass
    except (sqlite3.Error, PyMongoError):
        pass


def init_auth_db() -> None:
    """Initialize MongoDB collections/indexes and migrate any prior local users."""
    if init_mongodb():
        _migrate_legacy_sqlite_users()


def _hash_password(password: str, salt_hex: str | None = None) -> tuple[str, str]:
    salt = bytes.fromhex(salt_hex) if salt_hex else secrets.token_bytes(16)
    derived = hashlib.scrypt(
        password.encode("utf-8"),
        salt=salt,
        n=16384,
        r=8,
        p=1,
        dklen=32,
    )
    return derived.hex(), salt.hex()


def _sign_token(raw_token: str) -> str:
    sig = hmac.new(
        _SERVER_SECRET.encode("utf-8"),
        raw_token.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return f"{raw_token}.{sig}"


def _serialize_user(doc: dict) -> dict:
    return {
        "id": str(doc["_id"]),
        "full_name": doc["full_name"],
        "email": doc["email"],
        "role": doc["role"],
    }


def register_user(full_name: str, email: str, password: str, role: str) -> dict:
    """Register a new user account in MongoDB after validating inputs."""
    normalized_email = email.strip().lower()
    if not _EMAIL_REGEX.match(normalized_email):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        )

    cleaned_name = " ".join(full_name.strip().split())
    if len(cleaned_name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Full name must be at least 2 characters.",
        )

    if len(password) < 8 or not re.search(r"[A-Za-z]", password) or not re.search(r"\d", password):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must be at least 8 characters and include both letters and numbers.",
        )

    pwd_hash, pwd_salt = _hash_password(password)
    now = datetime.now(timezone.utc)

    try:
        db = get_db()
        res = db.users.insert_one(
            {
                "full_name": cleaned_name,
                "email": normalized_email,
                "role": role,
                "password_hash": pwd_hash,
                "password_salt": pwd_salt,
                "created_at_utc": now,
            }
        )
        user_id = str(res.inserted_id)
    except DuplicateKeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from exc
    except PyMongoError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"MongoDB storage unavailable: {exc}",
        ) from exc

    log_audit_event(
        action="USER_REGISTERED",
        user_id=user_id,
        email=normalized_email,
        details={"role": role},
    )

    return {
        "message": "Account created successfully. Please sign in to continue.",
        "user": {
            "id": user_id,
            "full_name": cleaned_name,
            "email": normalized_email,
            "role": role,
        },
    }


def authenticate_user(email: str, password: str) -> dict:
    """Verify credentials against MongoDB and issue a persistent Bearer token."""
    normalized_email = email.strip().lower()

    try:
        db = get_db()
        user_doc = db.users.find_one({"email": normalized_email})
    except PyMongoError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"MongoDB storage unavailable: {exc}",
        ) from exc

    if user_doc is None:
        log_audit_event(
            action="USER_LOGIN_FAILED",
            email=normalized_email,
            details={"reason": "unknown_email"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    candidate_hash, _ = _hash_password(password, user_doc["password_salt"])
    if not hmac.compare_digest(candidate_hash, user_doc["password_hash"]):
        log_audit_event(
            action="USER_LOGIN_FAILED",
            user_id=str(user_doc["_id"]),
            email=normalized_email,
            details={"reason": "wrong_password"},
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    now = datetime.now(timezone.utc)
    expires = now + timedelta(hours=SESSION_TTL_HOURS)
    token = _sign_token(secrets.token_urlsafe(32))
    user_id = str(user_doc["_id"])

    try:
        db.sessions.insert_one(
            {
                "token": token,
                "user_id": user_id,
                "created_at_utc": now,
                "expires_at": expires,
            }
        )
    except PyMongoError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Unable to store session in MongoDB: {exc}",
        ) from exc

    log_audit_event(
        action="USER_LOGIN",
        user_id=user_id,
        email=normalized_email,
        details={"role": user_doc["role"]},
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_at_utc": expires.isoformat(),
        "user": _serialize_user(user_doc),
    }


def get_session_user(token: str) -> dict:
    """Validate an active MongoDB session token and return the associated user."""
    if not token or "." not in token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing session token.",
        )

    now = datetime.now(timezone.utc)
    try:
        db = get_db()
        sess = db.sessions.find_one({"token": token})
        if sess is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session not found or has been signed out.",
            )

        expires_at = sess["expires_at"]
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at <= now:
            db.sessions.delete_one({"token": token})
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Session expired. Please sign in again.",
            )

        try:
            oid = ObjectId(sess["user_id"])
        except (InvalidId, TypeError) as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid user reference in session.",
            ) from exc

        user_doc = db.users.find_one({"_id": oid})
        if user_doc is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Account no longer exists.",
            )
    except HTTPException:
        raise
    except PyMongoError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"MongoDB storage unavailable: {exc}",
        ) from exc

    return _serialize_user(user_doc)


def revoke_session(token: str) -> None:
    """Delete a session token from MongoDB on sign-out."""
    if not token:
        return
    try:
        db = get_db()
        sess = db.sessions.find_one_and_delete({"token": token})
        if sess:
            log_audit_event(
                action="USER_LOGOUT",
                user_id=sess.get("user_id"),
            )
    except PyMongoError:
        pass
