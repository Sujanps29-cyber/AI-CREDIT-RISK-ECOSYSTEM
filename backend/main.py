
from datetime import datetime, timezone
from pathlib import Path
import json
import sys

from bson import ObjectId
from bson.errors import InvalidId
import joblib
import numpy as np
import pandas as pd
import shap

from fastapi import FastAPI, Header, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.auth import (  # noqa: E402
    authenticate_user,
    get_session_user,
    init_auth_db,
    register_user,
    revoke_session,
)
from backend.database import (  # noqa: E402
    get_db,
    log_audit_event,
    ping_mongodb,
)
from backend.schemas import (  # noqa: E402
    ApplicantInput,
    IndianHighTicketInput,
    IndianRetailInput,
    UserLoginInput,
    UserRegisterInput,
)
from backend.shap_narrator import (  # noqa: E402
    compute_global_importance_list,
    enrich_shap_explanation,
)

init_auth_db()


# ============================================================
# 1. PROJECT PATHS
# ============================================================

MODELS_DIR = PROJECT_ROOT / "models"
INDIAN_MODELS_DIR = MODELS_DIR / "indian_credit_model"

MODEL_PATH = MODELS_DIR / "credit_risk_model.joblib"
METADATA_PATH = MODELS_DIR / "model_metadata.json"
SHAP_BACKGROUND_PATH = MODELS_DIR / "shap_background.joblib"


# ============================================================
# 2. FASTAPI APPLICATION
# ============================================================

app = FastAPI(
    title="AI Credit Risk Ecosystem API",
    description=(
        "Credit-risk assessment and explainability API. "
        "Predictions are experimental estimates, not lending decisions."
    ),
    version="1.2.0",
)


# ============================================================
# 3. CORS CONFIGURATION
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# 4. LOAD SAVED MODEL AND PREPROCESSOR
# ============================================================

try:
    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"Model file not found: {MODEL_PATH}"
        )

    bundle = joblib.load(MODEL_PATH)

    model = bundle["model"]
    preprocessor = bundle["preprocessor"]

    REVIEW_THRESHOLD = float(bundle["review_threshold"])
    MODEL_VERSION = bundle["model_version"]

    NUMERICAL_FEATURES = list(bundle["numerical_features"])
    CATEGORICAL_FEATURES = list(bundle["categorical_features"])

    FEATURE_NAMES = list(
        preprocessor.get_feature_names_out()
    )

    if len(FEATURE_NAMES) != model.n_features_in_:
        raise ValueError(
            "Model and preprocessor feature counts do not match."
        )

except (OSError, KeyError, ValueError) as exc:
    raise RuntimeError(
        f"Unable to load model artifacts: {exc}"
    ) from exc


# ============================================================
# 5. INITIALIZE SHAP
# ============================================================

shap_explainer = None
shap_initialization_error = None

try:
    if not SHAP_BACKGROUND_PATH.exists():
        raise FileNotFoundError(
            f"SHAP background not found: {SHAP_BACKGROUND_PATH}"
        )

    shap_background = joblib.load(SHAP_BACKGROUND_PATH)

    if shap_background.shape[1] != model.n_features_in_:
        raise ValueError(
            "SHAP background feature count does not match the model."
        )

    shap_explainer = shap.LinearExplainer(
        model,
        shap_background,
    )

except Exception as exc:
    # Prediction endpoints remain available if SHAP fails.
    shap_initialization_error = str(exc)


# ============================================================
# 5B. LOAD INDIAN CREDIT RISK ENGINES
# ============================================================

def _build_shap_explainer(model_name: str, estimator, background: np.ndarray):
    if model_name == "LogisticRegression":
        return shap.LinearExplainer(estimator, background)
    return shap.TreeExplainer(estimator)


def _load_indian_engine(model_file: str, bg_file: str, meta_file: str) -> dict | None:
    m_path = INDIAN_MODELS_DIR / model_file
    b_path = INDIAN_MODELS_DIR / bg_file
    meta_path = INDIAN_MODELS_DIR / meta_file
    if not m_path.exists():
        return None
    bundle_obj = joblib.load(m_path)
    explainer_obj = None
    if b_path.exists():
        bg = joblib.load(b_path)
        explainer_obj = _build_shap_explainer(
            bundle_obj["model_name"], bundle_obj["model"], bg
        )
    meta_obj = {}
    if meta_path.exists():
        with meta_path.open("r", encoding="utf-8") as mf:
            meta_obj = json.load(mf)
    return {
        "bundle": bundle_obj,
        "explainer": explainer_obj,
        "metadata": meta_obj,
    }


indian_engines = {
    "retail": _load_indian_engine(
        "retail_model.joblib",
        "retail_shap_background.joblib",
        "retail_metadata.json",
    ),
    "high_ticket": _load_indian_engine(
        "high_ticket_model.joblib",
        "high_ticket_shap_background.joblib",
        "high_ticket_metadata.json",
    ),
}


# ============================================================
# 6. BASIC ENDPOINTS
# ============================================================

@app.get("/")
def home():
    return {
        "message": "AI Credit Risk Ecosystem API is running",
        "model_version": MODEL_VERSION,
        "indian_engines_loaded": [
            k for k, v in indian_engines.items() if v is not None
        ],
    }


@app.get("/health")
def health_check():
    mongo = ping_mongodb()
    return {
        "status": "ok",
        "model_loaded": model is not None,
        "shap_available": shap_explainer is not None,
        "indian_retail_loaded": indian_engines["retail"] is not None,
        "indian_high_ticket_loaded": indian_engines["high_ticket"] is not None,
        "mongodb_connected": mongo["connected"],
        "mongodb_database": mongo["database"],
    }


@app.get("/model-info")
def model_info():
    if not METADATA_PATH.exists():
        raise HTTPException(
            status_code=503,
            detail="Model metadata is not available.",
        )

    try:
        with METADATA_PATH.open("r", encoding="utf-8") as file:
            return json.load(file)

    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=500,
            detail="Unable to read model metadata.",
        ) from exc


@app.get("/indian/model-info")
def indian_model_info():
    comp_path = INDIAN_MODELS_DIR / "training_comparison.json"
    if not comp_path.exists():
        raise HTTPException(
            status_code=503,
            detail="Indian model metadata is not available.",
        )
    with comp_path.open("r", encoding="utf-8") as file:
        return json.load(file)


LEGACY_FEATURE_LABELS = {
    "checking_account_status": "Checking Account Status",
    "duration_in_month": "Loan Duration (Months)",
    "credit_history": "Credit History Track Record",
    "purpose": "Loan Purpose",
    "credit_amount": "Credit Amount (DM)",
    "savings_account_bonds": "Savings / Bonds Liquidity",
    "employment": "Employment Tenure",
    "installment": "Installment Rate Tier",
    "status_n_sex": "Applicant Personal Status",
    "other_debtors_guarantors": "Guarantors / Co-Debtors",
    "residence": "Residence Duration (Years)",
    "property": "Property Collateral Tier",
    "age_in_years": "Applicant Age (Years)",
    "other_installment_plans": "Other Installment Commitments",
    "housing": "Housing Ownership Status",
    "existing_credits_no": "Existing Bank Credits",
    "job": "Occupation Classification",
    "liability_responsibles": "Financial Dependents",
    "telephone": "Registered Telephone",
    "foreign_worker": "Residency Status",
    "Age_Group": "Age Cohort Bracket",
    "Loan_Size": "Loan Size Tier",
    "Credit_Burden_Score": "Composite Credit Burden Score",
    "Employment_Stability_Score": "Employment Stability Score",
}


@app.get("/shap/global-summary")
def shap_global_summary():
    """Return global feature weight & importance rankings across loaded engines."""
    engines_out: dict[str, dict] = {}

    retail = indian_engines.get("retail")
    if retail:
        rb = retail["bundle"]
        r_num = rb["numerical_features"]
        r_cat = rb["categorical_features"]
        engines_out["retail"] = {
            "model_version": rb["model_version"],
            "selected_model": rb["model_name"],
            "scale": "log_odds",
            "features": compute_global_importance_list(
                estimator=rb["model"],
                model_name=rb["model_name"],
                transformed_feature_names=rb["feature_names"],
                group_mapper=lambda name: _map_indian_feature(name, r_num, r_cat),
                label_map=INDIAN_FEATURE_LABELS,
            ),
        }

    crore = indian_engines.get("high_ticket")
    if crore:
        cb = crore["bundle"]
        c_num = cb["numerical_features"]
        c_cat = cb["categorical_features"]
        engines_out["high_ticket"] = {
            "model_version": cb["model_version"],
            "selected_model": cb["model_name"],
            "scale": "probability",
            "features": compute_global_importance_list(
                estimator=cb["model"],
                model_name=cb["model_name"],
                transformed_feature_names=cb["feature_names"],
                group_mapper=lambda name: _map_indian_feature(name, c_num, c_cat),
                label_map=INDIAN_FEATURE_LABELS,
            ),
        }

    engines_out["legacy"] = {
        "model_version": MODEL_VERSION,
        "selected_model": "LogisticRegression",
        "scale": "log_odds",
        "features": compute_global_importance_list(
            estimator=model,
            model_name="LogisticRegression",
            transformed_feature_names=FEATURE_NAMES,
            group_mapper=get_original_feature_name,
            label_map=LEGACY_FEATURE_LABELS,
        ),
    }

    return {"engines": engines_out}


# ============================================================
# 7. PREPARE APPLICANT DATA
# ============================================================

def prepare_applicant(applicant: ApplicantInput) -> pd.DataFrame:
    data = applicant.model_dump()

    column_mapping = {
        "duration_in_month": "Duration in month",
        "credit_amount": "Credit amount",
        "installment": "Installment",
        "residence": "residence",
        "age_in_years": "Age in years",
        "existing_credits_no": "existing credits no.",
        "liability_responsibles": "liability responsibles",
        "checking_account_status": "checking account status",
        "credit_history": "Credit history",
        "purpose": "Purpose",
        "savings_account_bonds": "Savings account/bonds",
        "employment": "employment",
        "status_n_sex": "status n sex",
        "other_debtors_guarantors": "Other debtors / guarantors",
        "property": "Property",
        "other_installment_plans": "Other installment plans",
        "housing": "Housing",
        "job": "Job",
        "telephone": "Telephone",
        "foreign_worker": "foreign worker",
    }

    row = {
        column_mapping[key]: value
        for key, value in data.items()
    }

    # Match the original feature-engineering boundaries.
    age = data["age_in_years"]

    if age <= 25:
        age_group = "Young"
    elif age <= 40:
        age_group = "Adult"
    elif age <= 60:
        age_group = "Middle_Age"
    else:
        age_group = "Senior"

    amount = data["credit_amount"]

    if amount <= 2000:
        loan_size = "Small"
    elif amount <= 5000:
        loan_size = "Medium"
    elif amount <= 10000:
        loan_size = "Large"
    else:
        loan_size = "Very_Large"

    duration = data["duration_in_month"]

    if duration <= 0:
        raise ValueError("Duration must be greater than zero.")

    employment_scores = {
        "A71": 1,
        "A72": 2,
        "A73": 3,
        "A74": 4,
        "A75": 5,
    }

    employment = data["employment"]

    if employment not in employment_scores:
        raise ValueError(
            f"Unsupported employment category: {employment}"
        )

    row["Age_Group"] = age_group
    row["Loan_Size"] = loan_size
    row["Credit_Burden_Score"] = amount / duration
    row["Employment_Stability_Score"] = employment_scores[employment]

    expected_columns = NUMERICAL_FEATURES + CATEGORICAL_FEATURES

    missing = set(expected_columns) - set(row)

    if missing:
        raise ValueError(
            f"Missing model input features: {sorted(missing)}"
        )

    return pd.DataFrame(
        [[row[column] for column in expected_columns]],
        columns=expected_columns,
    )


# ============================================================
# 8. SHARED PREDICTION HELPER
# ============================================================

def get_prediction_result(processed):
    probabilities = model.predict_proba(processed)[0]
    classes = list(model.classes_)

    bad_index = classes.index(1)
    good_index = classes.index(0)

    bad_probability = float(probabilities[bad_index])
    good_probability = float(probabilities[good_index])

    flagged = bad_probability >= REVIEW_THRESHOLD

    return {
        "model_version": MODEL_VERSION,
        "bad_risk_probability": round(bad_probability, 4),
        "good_risk_probability": round(good_probability, 4),
        "review_threshold": REVIEW_THRESHOLD,
        "flagged_for_review": flagged,
        "message": (
            "Flagged for manual review. This is not an automatic rejection."
            if flagged
            else
            "Not flagged by the configured review threshold. "
            "This is not an automatic approval."
        ),
    }


# ============================================================
# 9. PREDICTION ENDPOINT
# ============================================================

@app.post("/predict")
def predict(applicant: ApplicantInput):
    try:
        applicant_df = prepare_applicant(applicant)
        processed = preprocessor.transform(applicant_df)

        return get_prediction_result(processed)

    except (ValueError, KeyError) as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to process applicant: {exc}",
        ) from exc


# ============================================================
# 10. MAP TRANSFORMED FEATURES TO ORIGINAL FEATURES
# ============================================================

def get_original_feature_name(transformed_name: str) -> str:
    if "__" in transformed_name:
        original_name = transformed_name.split("__", 1)[1]
    else:
        original_name = transformed_name

    if original_name in NUMERICAL_FEATURES:
        return original_name

    for column in sorted(CATEGORICAL_FEATURES, key=len, reverse=True):
        if original_name.startswith(column + "_"):
            return column

    return original_name


# ============================================================
# 11. SHAP EXPLANATION ENDPOINT
# ============================================================

@app.post("/explain")
def explain(
    applicant: ApplicantInput,
    authorization: str | None = Header(default=None),
):
    if shap_explainer is None:
        raise HTTPException(
            status_code=503,
            detail=(
                "SHAP explanations are currently unavailable. "
                f"Initialization error: {shap_initialization_error}"
            ),
        )

    try:
        applicant_df = prepare_applicant(applicant)
        processed = preprocessor.transform(applicant_df)

        prediction = get_prediction_result(processed)

        shap_result = shap_explainer(processed)

        shap_values = np.asarray(shap_result.values)[0]

        base_value = float(
            np.asarray(shap_result.base_values).reshape(-1)[0]
        )

        decision_score = float(
            model.decision_function(processed)[0]
        )

        contribution_sum = float(shap_values.sum())

        reconciliation_error = (
            base_value + contribution_sum - decision_score
        )

        grouped_contributions = {}

        for transformed_name, contribution in zip(
            FEATURE_NAMES,
            shap_values,
        ):
            original_name = get_original_feature_name(
                transformed_name
            )

            grouped_contributions[original_name] = (
                grouped_contributions.get(original_name, 0.0)
                + float(contribution)
            )

        ranked_contributions = sorted(
            grouped_contributions.items(),
            key=lambda item: abs(item[1]),
            reverse=True,
        )

        feature_values = applicant_df.iloc[0].to_dict()
        enriched = enrich_shap_explanation(
            ranked_contributions=ranked_contributions,
            label_map=LEGACY_FEATURE_LABELS,
            feature_values=feature_values,
            base_value=base_value,
            decision_score=decision_score,
            bad_prob=float(prediction["bad_risk_probability"]),
            threshold=REVIEW_THRESHOLD,
            flagged=bool(prediction["flagged_for_review"]),
            scale="log_odds",
            model_name="LogisticRegression (v1)",
        )

        result_payload = {
            **prediction,
            "explanation_scale": "log_odds",
            "base_value": round(base_value, 6),
            "decision_score": round(decision_score, 6),
            "shap_contribution_sum": round(contribution_sum, 6),
            "reconciliation_error": round(
                reconciliation_error, 8
            ),
            **enriched,
            "explanation_note": (
                "Positive contributions increase the model's bad-risk "
                "score; negative contributions decrease it. Contributions "
                "are on the log-odds scale, not percentage points. They "
                "explain model behavior, not causation. This prototype "
                "does not make automatic lending decisions."
            ),
        }

        saved_id = _persist_assessment_if_authenticated(
            authorization=authorization,
            engine_title="Original Prototype (credit-risk-v1)",
            product_label="Legacy German Credit",
            amount_display=f"{applicant.credit_amount} DM",
            input_payload=applicant.model_dump(),
            result_payload=result_payload,
        )
        if saved_id:
            result_payload["assessment_id"] = saved_id

        return result_payload

    except (ValueError, KeyError) as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Unable to explain applicant: {exc}",
        ) from exc


# ============================================================
# 12. INDIAN MULTI-ENGINE PREDICTION & SHAP ENDPOINTS
# ============================================================

INDIAN_FEATURE_LABELS = {
    "cibil_score": "CIBIL Credit Score",
    "late_payments_last_12m": "Late Payments (Last 12 Months)",
    "credit_utilization_ratio_pct": "Credit Utilization (%)",
    "foir_pct": "FOIR / EMI-to-Income Ratio (%)",
    "loan_to_income_ratio": "Loan-to-Income Ratio",
    "estimated_new_emi_inr": "Estimated New Loan EMI (INR)",
    "estimated_emi_inr": "Estimated Monthly EMI (INR)",
    "total_monthly_emi_inr": "Total Monthly EMI Obligations (INR)",
    "existing_emi_monthly_inr": "Existing Monthly EMI (INR)",
    "monthly_income_inr": "Monthly Income (INR)",
    "annual_income_inr": "Annual Income (INR)",
    "income_annum": "Annual Income (INR)",
    "loan_amount_requested_inr": "Requested Loan Amount (INR)",
    "loan_amount": "Requested Loan Amount (INR)",
    "loan_tenure_months": "Loan Tenure (Months)",
    "loan_term": "Loan Tenure (Years)",
    "interest_rate_offered_pct": "Interest Rate (% p.a.)",
    "existing_loans_count": "Existing Active Loans",
    "num_credit_inquiries_last_6m": "Credit Inquiries (Last 6 Months)",
    "bank_account_vintage_years": "Bank Account Vintage (Years)",
    "loan_purpose": "Loan Product / Purpose",
    "employment_type": "Employment Profile",
    "collateral_provided": "Collateral Security",
    "city_tier": "City Tier",
    "state": "State",
    "total_assets_inr": "Total Declared Assets (INR)",
    "asset_to_loan_ratio": "Asset Coverage Ratio",
    "residential_assets_value": "Residential Property Assets (INR)",
    "commercial_assets_value": "Commercial Assets (INR)",
    "luxury_assets_value": "Luxury Assets (INR)",
    "bank_asset_value": "Bank / Liquid Assets (INR)",
    "no_of_dependents": "Number of Dependents",
    "education": "Education Level",
    "self_employed": "Self-Employed Status",
    "log_loan_amount": "Loan Amount Scale (Log)",
    "log_monthly_income": "Monthly Income Scale (Log)",
    "log_income_annum": "Annual Income Scale (Log)",
}


def _map_indian_feature(
    transformed_name: str,
    num_features: list[str],
    cat_features: list[str],
) -> str:
    raw = transformed_name.split("__", 1)[1] if "__" in transformed_name else transformed_name
    if raw in num_features:
        return raw
    for col in sorted(cat_features, key=len, reverse=True):
        if raw.startswith(col + "_"):
            return col
    return raw


def _run_indian_engine(engine_key: str, payload: dict, include_shap: bool) -> dict:
    engine = indian_engines.get(engine_key)
    if engine is None:
        raise HTTPException(
            status_code=503,
            detail=f"Indian engine '{engine_key}' is not loaded.",
        )

    bundle_obj = engine["bundle"]
    clf = bundle_obj["model"]
    model_name = bundle_obj["model_name"]
    prep = bundle_obj["preprocessor"]
    num_cols = bundle_obj["numerical_features"]
    cat_cols = bundle_obj["categorical_features"]
    feat_names = bundle_obj["feature_names"]
    threshold = float(bundle_obj["review_threshold"])
    meta = engine["metadata"]

    raw_df = pd.DataFrame([payload])
    engineered_df = prep.named_steps["engineer"].transform(raw_df)
    processed = prep.transform(raw_df)

    probs = clf.predict_proba(processed)[0]
    classes = list(clf.classes_)
    bad_prob = float(probs[classes.index(1)])
    good_prob = float(probs[classes.index(0)])
    flagged = bad_prob >= threshold

    if bad_prob < threshold * 0.6:
        risk_tier = "Low Risk"
    elif bad_prob < threshold:
        risk_tier = "Moderate Risk"
    elif bad_prob < min(0.85, threshold + 0.25):
        risk_tier = "Elevated Review"
    else:
        risk_tier = "High Risk"

    loan_amt = float(
        payload.get("loan_amount_requested_inr", payload.get("loan_amount", 0.0))
    )
    train_min, train_max = meta.get("loan_amount_range_inr", [0, 0])
    out_of_range = bool(train_max and (loan_amt < train_min or loan_amt > train_max))

    row_eng = engineered_df.iloc[0]
    derived_metrics = {
        "loan_amount_inr": round(loan_amt, 2),
        "loan_to_income_ratio": round(float(row_eng.get("loan_to_income_ratio", 0.0)), 3),
        "foir_pct": round(float(row_eng.get("foir_pct", 0.0)), 2),
        "estimated_emi_inr": round(
            float(row_eng.get("estimated_new_emi_inr", row_eng.get("estimated_emi_inr", 0.0))),
            2,
        ),
        "out_of_training_range": out_of_range,
        "training_loan_range_inr": [train_min, train_max],
    }
    if "total_assets_inr" in row_eng:
        derived_metrics["total_assets_inr"] = round(float(row_eng["total_assets_inr"]), 2)
        derived_metrics["asset_to_loan_ratio"] = round(
            float(row_eng["asset_to_loan_ratio"]), 3
        )

    response = {
        "engine": engine_key,
        "model_version": bundle_obj["model_version"],
        "selected_model": model_name,
        "currency": "INR",
        "data_nature": meta.get("data_nature", "Indian credit prototype dataset"),
        "bad_risk_probability": round(bad_prob, 4),
        "good_risk_probability": round(good_prob, 4),
        "review_threshold": threshold,
        "flagged_for_review": flagged,
        "risk_tier": risk_tier,
        "derived_metrics": derived_metrics,
        "message": (
            "Flagged for manual underwriting review. This is an experimental decision-support estimate, not an automatic rejection."
            if flagged
            else "Within configured review threshold. This is an experimental decision-support estimate, not an automatic approval."
        ),
    }

    if not include_shap:
        return response

    explainer = engine["explainer"]
    if explainer is None:
        raise HTTPException(
            status_code=503,
            detail=f"SHAP explainer for '{engine_key}' is unavailable.",
        )

    if model_name == "LogisticRegression":
        exp = explainer(processed)
        vals = np.asarray(exp.values)[0]
        base_val = float(np.asarray(exp.base_values).reshape(-1)[0])
        decision_score = float(clf.decision_function(processed)[0])
        scale = "log_odds"
    elif model_name == "XGBoost":
        exp = explainer(processed)
        vals = np.asarray(exp.values)[0]
        base_val = float(np.asarray(exp.base_values).reshape(-1)[0])
        decision_score = float(clf.predict(processed, output_margin=True)[0])
        scale = "log_odds"
    else:
        raw_vals = explainer.shap_values(processed)
        if isinstance(raw_vals, list):
            vals = np.asarray(raw_vals[1])[0]
            base_val = float(np.asarray(explainer.expected_value[1]).reshape(-1)[0])
        else:
            arr = np.asarray(raw_vals)
            vals = arr[0, :, 1] if arr.ndim == 3 else arr[0]
            ev = np.asarray(explainer.expected_value).reshape(-1)
            base_val = float(ev[1] if len(ev) > 1 else ev[0])
        decision_score = float(clf.predict_proba(processed)[0, 1])
        scale = "probability"

    contrib_sum = float(vals.sum())
    recon_error = base_val + contrib_sum - decision_score

    grouped: dict[str, float] = {}
    for t_name, c_val in zip(feat_names, vals):
        orig = _map_indian_feature(t_name, num_cols, cat_cols)
        grouped[orig] = grouped.get(orig, 0.0) + float(c_val)

    ranked = sorted(grouped.items(), key=lambda x: abs(x[1]), reverse=True)
    merged_values = {**payload, **row_eng.to_dict()}
    enriched = enrich_shap_explanation(
        ranked_contributions=ranked,
        label_map=INDIAN_FEATURE_LABELS,
        feature_values=merged_values,
        base_value=base_val,
        decision_score=decision_score,
        bad_prob=bad_prob,
        threshold=threshold,
        flagged=flagged,
        scale=scale,
        model_name=model_name,
    )

    response.update(
        {
            "explanation_scale": scale,
            "base_value": round(base_val, 6),
            "decision_score": round(decision_score, 6),
            "shap_contribution_sum": round(contrib_sum, 6),
            "reconciliation_error": round(recon_error, 8),
            **enriched,
            "explanation_note": (
                f"SHAP contributions are reported on the {scale.replace('_', ' ')} scale. "
                "Positive values increase predicted risk; negative values reduce it. "
                "Explanations reflect learned model behavior, not causal proof."
            ),
        }
    )
    return response


@app.post("/predict/indian-retail")
def predict_indian_retail(applicant: IndianRetailInput):
    return _run_indian_engine("retail", applicant.model_dump(), include_shap=False)


@app.post("/explain/indian-retail")
def explain_indian_retail(
    applicant: IndianRetailInput,
    authorization: str | None = Header(default=None),
):
    payload = applicant.model_dump()
    result_payload = _run_indian_engine("retail", payload, include_shap=True)
    amt = float(payload["loan_amount_requested_inr"])
    saved_id = _persist_assessment_if_authenticated(
        authorization=authorization,
        engine_title="Indian Retail & Multi-Purpose",
        product_label=payload["loan_purpose"],
        amount_display=_format_inr_compact(amt),
        input_payload=payload,
        result_payload=result_payload,
    )
    if saved_id:
        result_payload["assessment_id"] = saved_id
    return result_payload


@app.post("/predict/indian-high-ticket")
def predict_indian_high_ticket(applicant: IndianHighTicketInput):
    return _run_indian_engine("high_ticket", applicant.model_dump(), include_shap=False)


@app.post("/explain/indian-high-ticket")
def explain_indian_high_ticket(
    applicant: IndianHighTicketInput,
    authorization: str | None = Header(default=None),
):
    payload = applicant.model_dump()
    result_payload = _run_indian_engine("high_ticket", payload, include_shap=True)
    amt = float(payload["loan_amount"])
    saved_id = _persist_assessment_if_authenticated(
        authorization=authorization,
        engine_title="Indian Crore & Asset-Backed",
        product_label="High-Ticket Asset Loan",
        amount_display=_format_inr_compact(amt),
        input_payload=payload,
        result_payload=result_payload,
    )
    if saved_id:
        result_payload["assessment_id"] = saved_id
    return result_payload


# ============================================================
# 13. MONGODB ASSESSMENT LEDGER & AUDIT HELPERS
# ============================================================

def _format_inr_compact(amount: float) -> str:
    if amount >= 10_000_000:
        return f"₹{amount / 10_000_000:.2f} Cr"
    if amount >= 100_000:
        return f"₹{amount / 100_000:.2f} L"
    if amount >= 1_000:
        return f"₹{amount / 1_000:.1f} K"
    return f"₹{amount:.0f}"


def _persist_assessment_if_authenticated(
    authorization: str | None,
    engine_title: str,
    product_label: str,
    amount_display: str,
    input_payload: dict,
    result_payload: dict,
) -> str | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    try:
        user = get_session_user(token)
    except HTTPException:
        return None

    try:
        db = get_db()
        now = datetime.now(timezone.utc)
        doc = {
            "user_id": user["id"],
            "user_email": user["email"],
            "engine": engine_title,
            "product": product_label,
            "amount_display": amount_display,
            "model_version": result_payload.get("model_version"),
            "bad_risk_probability": result_payload.get("bad_risk_probability"),
            "risk_tier": result_payload.get(
                "risk_tier",
                "Flagged" if result_payload.get("flagged_for_review") else "Clear",
            ),
            "flagged_for_review": bool(result_payload.get("flagged_for_review")),
            "input_payload": input_payload,
            "full_result": result_payload,
            "created_at_utc": now,
        }
        res = db.assessments.insert_one(doc)
        assessment_id = str(res.inserted_id)
        log_audit_event(
            action="ASSESSMENT_SAVED",
            user_id=user["id"],
            email=user["email"],
            details={
                "assessment_id": assessment_id,
                "model_version": doc["model_version"],
                "product": product_label,
                "amount_display": amount_display,
            },
        )
        return assessment_id
    except Exception:
        return None


# ============================================================
# 14. AUTHENTICATION & MONGODB LEDGER ENDPOINTS
# ============================================================

def _extract_bearer_token(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authorization header.",
        )
    return authorization.split(" ", 1)[1].strip()


@app.post("/auth/register", status_code=status.HTTP_201_CREATED)
def auth_register(payload: UserRegisterInput):
    return register_user(
        full_name=payload.full_name,
        email=payload.email,
        password=payload.password,
        role=payload.role,
    )


@app.post("/auth/login")
def auth_login(payload: UserLoginInput):
    return authenticate_user(email=payload.email, password=payload.password)


@app.get("/auth/me")
def auth_me(authorization: str | None = Header(default=None)):
    token = _extract_bearer_token(authorization)
    return {"user": get_session_user(token)}


@app.post("/auth/logout")
def auth_logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.lower().startswith("bearer "):
        revoke_session(authorization.split(" ", 1)[1].strip())
    return {"message": "Signed out successfully."}


@app.get("/assessments")
def list_assessments(authorization: str | None = Header(default=None)):
    token = _extract_bearer_token(authorization)
    user = get_session_user(token)
    db = get_db()
    cursor = db.assessments.find({"user_id": user["id"]}).sort("created_at_utc", -1).limit(50)
    items = []
    for doc in cursor:
        created = doc.get("created_at_utc")
        items.append(
            {
                "id": str(doc["_id"]),
                "time": created.isoformat() if created else "",
                "engine": doc.get("engine", ""),
                "product": doc.get("product", ""),
                "amount": doc.get("amount_display", ""),
                "probability": doc.get("bad_risk_probability", 0),
                "riskTier": doc.get("risk_tier", ""),
                "flagged": bool(doc.get("flagged_for_review", False)),
                "model": doc.get("model_version", ""),
                "fullResult": doc.get("full_result", {}),
            }
        )
    return {"assessments": items}


@app.delete("/assessments/{assessment_id}")
def delete_assessment(
    assessment_id: str,
    authorization: str | None = Header(default=None),
):
    token = _extract_bearer_token(authorization)
    user = get_session_user(token)
    try:
        oid = ObjectId(assessment_id)
    except (InvalidId, TypeError) as exc:
        raise HTTPException(status_code=400, detail="Invalid assessment ID.") from exc

    db = get_db()
    deleted = db.assessments.find_one_and_delete({"_id": oid, "user_id": user["id"]})
    if deleted is None:
        raise HTTPException(status_code=404, detail="Assessment record not found.")

    log_audit_event(
        action="ASSESSMENT_DELETED",
        user_id=user["id"],
        email=user["email"],
        details={"assessment_id": assessment_id},
    )
    return {"message": "Assessment deleted.", "id": assessment_id}


@app.get("/audit-logs")
def list_audit_logs(authorization: str | None = Header(default=None)):
    token = _extract_bearer_token(authorization)
    user = get_session_user(token)
    db = get_db()
    cursor = db.audit_logs.find({"user_id": user["id"]}).sort("created_at_utc", -1).limit(30)
    logs = []
    for doc in cursor:
        created = doc.get("created_at_utc")
        logs.append(
            {
                "id": str(doc["_id"]),
                "action": doc.get("action"),
                "details": doc.get("details", {}),
                "created_at_utc": created.isoformat() if created else "",
            }
        )
    return {"logs": logs}