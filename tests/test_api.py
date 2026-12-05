"""Automated verification tests for legacy and Indian credit-risk API endpoints."""

from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_health_and_metadata():
    health = client.get("/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True
    assert body["shap_available"] is True
    assert body["indian_retail_loaded"] is True
    assert body["indian_high_ticket_loaded"] is True
    assert body["mongodb_connected"] is True
    assert body["mongodb_database"] == "credence_ai"

    info = client.get("/indian/model-info")
    assert info.status_code == 200
    assert "retail" in info.json()
    assert "high_ticket" in info.json()

    global_shap = client.get("/shap/global-summary")
    assert global_shap.status_code == 200
    engines = global_shap.json()["engines"]
    assert {"retail", "high_ticket", "legacy"}.issubset(engines.keys())
    assert len(engines["retail"]["features"]) >= 10
    assert len(engines["high_ticket"]["features"]) >= 8


def test_legacy_german_explain_preserved():
    payload = {
        "duration_in_month": 24,
        "credit_amount": 3500,
        "installment": 3,
        "residence": 2,
        "age_in_years": 32,
        "existing_credits_no": 1,
        "liability_responsibles": 1,
        "checking_account_status": "A12",
        "credit_history": "A32",
        "purpose": "A43",
        "savings_account_bonds": "A61",
        "employment": "A73",
        "status_n_sex": "A93",
        "other_debtors_guarantors": "A101",
        "property": "A121",
        "other_installment_plans": "A143",
        "housing": "A152",
        "job": "A173",
        "telephone": "A192",
        "foreign_worker": "A201",
    }
    res = client.post("/explain", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["model_version"] == "credit-risk-v1"
    assert abs(data["reconciliation_error"]) < 1e-4
    assert len(data["top_contributions"]) > 0


def test_indian_retail_small_loan_explain():
    payload = {
        "age": 31,
        "bank_account_vintage_years": 6,
        "monthly_income_inr": 85000,
        "existing_loans_count": 1,
        "existing_emi_monthly_inr": 12000,
        "credit_utilization_ratio_pct": 28.5,
        "num_credit_inquiries_last_6m": 1,
        "late_payments_last_12m": 0,
        "loan_amount_requested_inr": 450000,
        "loan_tenure_months": 36,
        "cibil_score": 765,
        "interest_rate_offered_pct": 12.5,
        "city_tier": "Tier 1",
        "state": "Maharashtra",
        "employment_type": "Salaried - Private",
        "loan_purpose": "Education",
        "collateral_provided": "No",
    }
    res = client.post("/explain/indian-retail", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["model_version"] == "indian-retail-default-v1"
    assert data["currency"] == "INR"
    assert abs(data["reconciliation_error"]) < 1e-4
    assert data["derived_metrics"]["out_of_training_range"] is False
    assert len(data["all_contributions"]) > 10
    assert "plain_reason" in data["all_contributions"][0]
    assert "input_value" in data["all_contributions"][0]
    assert "executive_summary" in data["shap_narrative"]


def test_indian_high_ticket_crore_loan_explain():
    payload = {
        "no_of_dependents": 2,
        "education": "Graduate",
        "self_employed": "No",
        "income_annum": 6500000,
        "loan_amount": 25000000,
        "loan_term": 15,
        "cibil_score": 785,
        "residential_assets_value": 32000000,
        "commercial_assets_value": 8000000,
        "luxury_assets_value": 4500000,
        "bank_asset_value": 6000000,
    }
    res = client.post("/explain/indian-high-ticket", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert data["model_version"] == "indian-crore-eligibility-v1"
    assert data["currency"] == "INR"
    assert abs(data["reconciliation_error"]) < 1e-4
    assert data["derived_metrics"]["asset_to_loan_ratio"] > 1.5


def test_auth_register_login_me_and_logout():
    import uuid

    unique_email = f"analyst.{uuid.uuid4().hex[:8]}@credence.test"
    reg = client.post(
        "/auth/register",
        json={
            "full_name": "Sujit Analyst",
            "email": unique_email,
            "password": "Password123",
            "role": "Credit Risk Analyst",
        },
    )
    assert reg.status_code == 201
    assert "Account created" in reg.json()["message"]

    dup = client.post(
        "/auth/register",
        json={
            "full_name": "Sujit Analyst",
            "email": unique_email,
            "password": "Password123",
            "role": "Credit Risk Analyst",
        },
    )
    assert dup.status_code == 409

    bad_login = client.post(
        "/auth/login",
        json={"email": unique_email, "password": "WrongPassword1"},
    )
    assert bad_login.status_code == 401

    login = client.post(
        "/auth/login",
        json={"email": unique_email, "password": "Password123"},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert login.json()["user"]["email"] == unique_email

    me = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["full_name"] == "Sujit Analyst"

    # Persist an assessment directly to MongoDB and verify GET/DELETE + audit logs
    retail_payload = {
        "age": 31,
        "bank_account_vintage_years": 6,
        "monthly_income_inr": 85000,
        "existing_loans_count": 1,
        "existing_emi_monthly_inr": 12000,
        "credit_utilization_ratio_pct": 28.5,
        "num_credit_inquiries_last_6m": 1,
        "late_payments_last_12m": 0,
        "loan_amount_requested_inr": 450000,
        "loan_tenure_months": 36,
        "cibil_score": 765,
        "interest_rate_offered_pct": 12.5,
        "city_tier": "Tier 1",
        "state": "Maharashtra",
        "employment_type": "Salaried - Private",
        "loan_purpose": "Education",
        "collateral_provided": "No",
    }
    explain_res = client.post(
        "/explain/indian-retail",
        json=retail_payload,
        headers={"Authorization": f"Bearer {token}"},
    )
    assert explain_res.status_code == 200
    assessment_id = explain_res.json().get("assessment_id")
    assert assessment_id

    listed = client.get("/assessments", headers={"Authorization": f"Bearer {token}"})
    assert listed.status_code == 200
    assert any(item["id"] == assessment_id for item in listed.json()["assessments"])

    logs = client.get("/audit-logs", headers={"Authorization": f"Bearer {token}"})
    assert logs.status_code == 200
    actions = {entry["action"] for entry in logs.json()["logs"]}
    assert {"USER_REGISTERED", "USER_LOGIN", "ASSESSMENT_SAVED"}.issubset(actions)

    deleted = client.delete(
        f"/assessments/{assessment_id}",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert deleted.status_code == 200

    out = client.post("/auth/logout", headers={"Authorization": f"Bearer {token}"})
    assert out.status_code == 200

    me_after = client.get("/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_after.status_code == 401
