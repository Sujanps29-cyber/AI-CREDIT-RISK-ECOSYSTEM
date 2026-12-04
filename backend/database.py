"""MongoDB connection, collection indexes, health check, and audit logging."""

from __future__ import annotations

from datetime import datetime, timezone
import os
from pathlib import Path

from dotenv import load_dotenv
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database
from pymongo.errors import PyMongoError


PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(PROJECT_ROOT / ".env")

MONGO_URI = os.environ.get("MONGO_URI", "mongodb://127.0.0.1:27017")
MONGO_DB_NAME = os.environ.get("MONGO_DB_NAME", "credence_ai")

_client: MongoClient | None = None


def get_mongo_client() -> MongoClient:
    """Return a singleton MongoClient configured with short server selection timeout."""
    global _client
    if _client is None:
        _client = MongoClient(
            MONGO_URI,
            serverSelectionTimeoutMS=3000,
            connectTimeoutMS=3000,
        )
    return _client


def get_db() -> Database:
    """Return the active CrEdEnCe MongoDB database handle."""
    return get_mongo_client()[MONGO_DB_NAME]


def init_mongodb() -> bool:
    """Verify MongoDB connectivity and create indexes for all collections."""
    try:
        db = get_db()
        db.command("ping")

        db.users.create_index([("email", ASCENDING)], unique=True)
        db.sessions.create_index([("token", ASCENDING)], unique=True)
        db.sessions.create_index([("expires_at", ASCENDING)], expireAfterSeconds=0)
        db.assessments.create_index([("user_id", ASCENDING), ("created_at_utc", DESCENDING)])
        db.audit_logs.create_index([("created_at_utc", DESCENDING)])
        db.audit_logs.create_index([("user_id", ASCENDING), ("created_at_utc", DESCENDING)])
        return True
    except PyMongoError:
        return False


def ping_mongodb() -> dict:
    """Return live MongoDB connectivity status for /health."""
    try:
        db = get_db()
        db.command("ping")
        return {"connected": True, "database": MONGO_DB_NAME}
    except PyMongoError as exc:
        return {"connected": False, "database": MONGO_DB_NAME, "error": str(exc)}


def log_audit_event(
    action: str,
    user_id: str | None = None,
    email: str | None = None,
    details: dict | None = None,
) -> None:
    """Persist an auditable security or assessment event in MongoDB."""
    try:
        db = get_db()
        db.audit_logs.insert_one(
            {
                "action": action,
                "user_id": user_id,
                "email": email,
                "details": details or {},
                "created_at_utc": datetime.now(timezone.utc),
            }
        )
    except PyMongoError:
        # Never crash primary inference flow if audit write fails transiently.
        pass
