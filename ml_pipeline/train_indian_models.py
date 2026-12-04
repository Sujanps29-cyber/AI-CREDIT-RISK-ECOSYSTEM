"""Train, compare, validate, and export Indian credit-risk ML models."""

from __future__ import annotations

from datetime import datetime, timezone
import json
from pathlib import Path
import sys

import joblib
import numpy as np
import pandas as pd
import shap
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_predict, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, RobustScaler
from xgboost import XGBClassifier

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ml_pipeline.indian_features import (  # noqa: E402
    HIGH_TICKET_BASE_NUMERICAL,
    HIGH_TICKET_CATEGORICAL_FEATURES,
    HIGH_TICKET_NUMERICAL_FEATURES,
    HighTicketFeatureEngineer,
    RETAIL_BASE_NUMERICAL,
    RETAIL_CATEGORICAL_FEATURES,
    RETAIL_NUMERICAL_FEATURES,
    RetailFeatureEngineer,
)


RAW_DIR = PROJECT_ROOT / "data" / "indian_credit" / "raw"
PROCESSED_DIR = PROJECT_ROOT / "data" / "indian_credit" / "processed"
OUT_DIR = PROJECT_ROOT / "models" / "indian_credit_model"


def build_column_transformer(num_cols: list[str], cat_cols: list[str]) -> ColumnTransformer:
    """Create a ColumnTransformer outputting dense float arrays."""
    return ColumnTransformer(
        transformers=[
            ("numerical", RobustScaler(), num_cols),
            (
                "categorical",
                OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                cat_cols,
            ),
        ]
    )


def build_preprocessor(engineer, num_cols: list[str], cat_cols: list[str]) -> Pipeline:
    """Create a scikit-learn preprocessing pipeline outputting dense float arrays."""
    return Pipeline([
        ("engineer", engineer),
        ("ct", build_column_transformer(num_cols, cat_cols)),
    ])


def build_models(pos_weight: float) -> dict[str, tuple[object, bool]]:
    """Return candidate estimators and whether SMOTE should run inside CV folds."""
    return {
        "LogisticRegression": (
            LogisticRegression(max_iter=2000, random_state=42, C=1.0),
            True,
        ),
        "RandomForest": (
            RandomForestClassifier(
                n_estimators=300,
                max_depth=12,
                min_samples_leaf=5,
                class_weight="balanced_subsample",
                random_state=42,
                n_jobs=-1,
            ),
            False,
        ),
        "XGBoost": (
            XGBClassifier(
                n_estimators=300,
                learning_rate=0.05,
                max_depth=5,
                subsample=0.85,
                colsample_bytree=0.85,
                scale_pos_weight=pos_weight,
                eval_metric="logloss",
                random_state=42,
                n_jobs=-1,
            ),
            False,
        ),
    }


def evaluate_predictions(y_true: np.ndarray, y_prob: np.ndarray, threshold: float) -> dict:
    """Compute comprehensive binary credit-risk metrics at a given threshold."""
    y_pred = (y_prob >= threshold).astype(int)
    cm = confusion_matrix(y_true, y_pred)
    return {
        "threshold": round(float(threshold), 4),
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_true, y_prob)), 4),
        "brier_score": round(float(brier_score_loss(y_true, y_prob)), 4),
        "confusion_matrix": {
            "tn": int(cm[0, 0]),
            "fp": int(cm[0, 1]),
            "fn": int(cm[1, 0]),
            "tp": int(cm[1, 1]),
        },
    }


def select_cost_sensitive_threshold(
    y_true: np.ndarray,
    oof_prob: np.ndarray,
    fn_cost: float = 4.0,
    fp_cost: float = 1.0,
) -> float:
    """Select review threshold on OOF probabilities minimizing expected FN-weighted cost."""
    best_thresh = 0.35
    best_score = float("inf")
    for t in np.linspace(0.15, 0.70, 56):
        y_pred = (oof_prob >= t).astype(int)
        cm = confusion_matrix(y_true, y_pred)
        fp = cm[0, 1]
        fn = cm[1, 0]
        cost = fn_cost * fn + fp_cost * fp
        if cost < best_score:
            best_score = cost
            best_thresh = float(t)
    return round(best_thresh, 2)


def verify_shap_explainer(model_name: str, estimator, X_bg: np.ndarray, X_sample: np.ndarray):
    """Build SHAP explainer and verify additivity on transformed sample."""
    if model_name == "LogisticRegression":
        explainer = shap.LinearExplainer(estimator, X_bg)
        exp = explainer(X_sample)
        vals = np.asarray(exp.values)[0]
        base = float(np.asarray(exp.base_values).reshape(-1)[0])
        score = float(estimator.decision_function(X_sample)[0])
        scale = "log_odds"
    elif model_name == "XGBoost":
        explainer = shap.TreeExplainer(estimator)
        exp = explainer(X_sample)
        vals = np.asarray(exp.values)[0]
        base = float(np.asarray(exp.base_values).reshape(-1)[0])
        score = float(estimator.predict(X_sample, output_margin=True)[0])
        scale = "log_odds"
    else:
        explainer = shap.TreeExplainer(estimator)
        raw_vals = explainer.shap_values(X_sample)
        if isinstance(raw_vals, list):
            vals = np.asarray(raw_vals[1])[0]
            base = float(np.asarray(explainer.expected_value[1]).reshape(-1)[0])
        else:
            arr = np.asarray(raw_vals)
            vals = arr[0, :, 1] if arr.ndim == 3 else arr[0]
            ev = np.asarray(explainer.expected_value).reshape(-1)
            base = float(ev[1] if len(ev) > 1 else ev[0])
        score = float(estimator.predict_proba(X_sample)[0, 1])
        scale = "probability"

    reconciliation_error = abs(base + float(vals.sum()) - score)
    return {
        "scale": scale,
        "base_value": round(base, 6),
        "score": round(score, 6),
        "reconciliation_error": round(float(reconciliation_error), 8),
    }


def train_dataset_suite(
    name: str,
    model_version: str,
    df: pd.DataFrame,
    target_col: str,
    input_cols: list[str],
    num_cols: list[str],
    cat_cols: list[str],
    engineer_cls,
    fn_cost: float,
    metadata_extra: dict,
    model_filename: str,
    bg_filename: str,
    meta_filename: str,
) -> dict:
    """Run CV comparison, test evaluation, artifact saving, and SHAP check."""
    X = df[input_cols].copy()
    y = df[target_col].astype(int).values

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, stratify=y, random_state=42
    )

    pos_count = int((y_train == 1).sum())
    neg_count = int((y_train == 0).sum())
    pos_weight = neg_count / max(pos_count, 1)

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    candidates = build_models(pos_weight)

    comparison = {}
    oof_probs = {}
    test_probs = {}
    fitted_bundles = {}

    for model_name, (est, use_smote) in candidates.items():
        ct_cv = build_column_transformer(num_cols, cat_cols)
        if use_smote:
            pipe_cv = ImbPipeline([
                ("engineer", engineer_cls()),
                ("ct", ct_cv),
                ("smote", SMOTE(random_state=42)),
                ("clf", est),
            ])
        else:
            pipe_cv = Pipeline([
                ("engineer", engineer_cls()),
                ("ct", ct_cv),
                ("clf", est),
            ])

        oof = cross_val_predict(
            pipe_cv, X_train, y_train, cv=cv, method="predict_proba", n_jobs=1
        )[:, 1]
        oof_probs[model_name] = oof

        # Fit fresh pipeline on full training fold
        prep_full = build_preprocessor(engineer_cls(), num_cols, cat_cols)
        X_train_t = prep_full.fit_transform(X_train, y_train)
        X_test_t = prep_full.transform(X_test)

        clf_final = build_models(pos_weight)[model_name][0]
        if use_smote:
            X_fit, y_fit = SMOTE(random_state=42).fit_resample(X_train_t, y_train)
        else:
            X_fit, y_fit = X_train_t, y_train

        clf_final.fit(X_fit, y_fit)
        t_prob = clf_final.predict_proba(X_test_t)[:, 1]
        test_probs[model_name] = t_prob

        thresh = select_cost_sensitive_threshold(y_train, oof, fn_cost=fn_cost, fp_cost=1.0)
        cv_metrics = evaluate_predictions(y_train, oof, thresh)
        test_metrics = evaluate_predictions(y_test, t_prob, thresh)

        comparison[model_name] = {
            "review_threshold": thresh,
            "cv_oof": cv_metrics,
            "test": test_metrics,
        }
        fitted_bundles[model_name] = (prep_full, clf_final, X_train_t, X_test_t, thresh)

    # Select winner by highest CV ROC-AUC + PR-AUC composite
    winner_name = max(
        comparison.keys(),
        key=lambda m: 0.6 * comparison[m]["cv_oof"]["roc_auc"]
        + 0.4 * comparison[m]["cv_oof"]["pr_auc"],
    )

    prep_win, clf_win, X_train_t_win, X_test_t_win, win_thresh = fitted_bundles[winner_name]
    feature_names = list(prep_win.named_steps["ct"].get_feature_names_out())

    rng = np.random.default_rng(42)
    bg_size = min(400, X_train_t_win.shape[0])
    bg_idx = rng.choice(X_train_t_win.shape[0], size=bg_size, replace=False)
    shap_bg = X_train_t_win[bg_idx]

    shap_check = verify_shap_explainer(
        winner_name, clf_win, shap_bg, X_test_t_win[:1]
    )

    bundle = {
        "model": clf_win,
        "model_name": winner_name,
        "preprocessor": prep_win,
        "numerical_features": num_cols,
        "categorical_features": cat_cols,
        "raw_input_columns": input_cols,
        "feature_names": feature_names,
        "review_threshold": win_thresh,
        "class_mapping": metadata_extra["class_mapping"],
        "model_version": model_version,
        "explanation_scale": shap_check["scale"],
    }

    joblib.dump(bundle, OUT_DIR / model_filename)
    joblib.dump(shap_bg, OUT_DIR / bg_filename)

    metadata = {
        "model_version": model_version,
        "selected_model": winner_name,
        "engine_name": name,
        "training_rows": int(len(X_train)),
        "test_rows": int(len(X_test)),
        "positive_rate_train": round(float(y_train.mean()), 4),
        "encoded_feature_count": len(feature_names),
        "review_threshold": win_thresh,
        "explanation_scale": shap_check["scale"],
        "shap_verification": shap_check,
        "test_metrics": comparison[winner_name]["test"],
        "cv_metrics": comparison[winner_name]["cv_oof"],
        "all_model_comparison": comparison,
        "created_at_utc": datetime.now(timezone.utc).isoformat(),
        **metadata_extra,
    }

    with (OUT_DIR / meta_filename).open("w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    print(f"\n=== {name} ({model_version}) ===")
    print(f"Winner: {winner_name} | Threshold: {win_thresh} | Encoded features: {len(feature_names)}")
    for m, res in comparison.items():
        tm = res["test"]
        print(
            f"  {m:18s} | Test ROC-AUC={tm['roc_auc']:.4f} PR-AUC={tm['pr_auc']:.4f} "
            f"Recall={tm['recall']:.4f} Prec={tm['precision']:.4f} F1={tm['f1']:.4f} Acc={tm['accuracy']:.4f}"
        )
    print(f"SHAP verification: {shap_check}")
    return metadata


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # ------------------------------------------------------------
    # 1. Retail Multi-Purpose Default Dataset (₹25K - ₹15.19 Lakhs)
    # ------------------------------------------------------------
    retail_raw = pd.read_csv(RAW_DIR / "india_personal_loan_default_risk_2026.csv")
    retail_raw = retail_raw.drop_duplicates().copy()
    # Drop identifier, leakage feature (default_risk_score), and demographic attributes
    retail_clean = retail_raw.drop(
        columns=["applicant_id", "default_risk_score", "gender", "marital_status"]
    )
    retail_clean.to_csv(PROCESSED_DIR / "retail_cleaned.csv", index=False)

    retail_input_cols = RETAIL_BASE_NUMERICAL + RETAIL_CATEGORICAL_FEATURES
    retail_meta = train_dataset_suite(
        name="Indian Retail & Multi-Purpose Default Engine",
        model_version="indian-retail-default-v1",
        df=retail_clean,
        target_col="default_flag",
        input_cols=retail_input_cols,
        num_cols=RETAIL_NUMERICAL_FEATURES,
        cat_cols=RETAIL_CATEGORICAL_FEATURES,
        engineer_cls=RetailFeatureEngineer,
        fn_cost=5.0,
        metadata_extra={
            "dataset_source": "kaggle:mansiaggarwal88/india-personal-loan-default-risk-cibil-2026",
            "data_nature": "Simulated Indian CIBIL & retail loan applicant dataset",
            "currency": "INR",
            "loan_amount_range_inr": [25000, 1519000],
            "class_mapping": {"0": "Low Default Risk (Repaid)", "1": "Default Risk"},
            "limitations": (
                "Trained on simulated Indian retail data; excludes gender, marital_status, "
                "and default_risk_score to prevent leakage and bias. Not validated on live bank NPAs."
            ),
        },
        model_filename="retail_model.joblib",
        bg_filename="retail_shap_background.joblib",
        meta_filename="retail_metadata.json",
    )

    # ------------------------------------------------------------
    # 2. High-Ticket Asset-Backed Engine (₹3 Lakhs - ₹3.95 Crores)
    # ------------------------------------------------------------
    ht_raw = pd.read_csv(RAW_DIR / "loan_approval_dataset.csv")
    ht_raw.columns = ht_raw.columns.str.strip()
    ht_clean = ht_raw.drop_duplicates().drop(columns=["loan_id"]).copy()
    for col in ["education", "self_employed", "loan_status"]:
        ht_clean[col] = ht_clean[col].astype(str).str.strip()
    for asset_col in [
        "residential_assets_value",
        "commercial_assets_value",
        "luxury_assets_value",
        "bank_asset_value",
    ]:
        ht_clean[asset_col] = np.maximum(ht_clean[asset_col], 0)
    ht_clean["risk_flag"] = (ht_clean["loan_status"] == "Rejected").astype(int)
    ht_clean.to_csv(PROCESSED_DIR / "high_ticket_cleaned.csv", index=False)

    ht_input_cols = HIGH_TICKET_BASE_NUMERICAL + HIGH_TICKET_CATEGORICAL_FEATURES
    ht_meta = train_dataset_suite(
        name="Indian High-Ticket & Crore Asset Eligibility Engine",
        model_version="indian-crore-eligibility-v1",
        df=ht_clean,
        target_col="risk_flag",
        input_cols=ht_input_cols,
        num_cols=HIGH_TICKET_NUMERICAL_FEATURES,
        cat_cols=HIGH_TICKET_CATEGORICAL_FEATURES,
        engineer_cls=HighTicketFeatureEngineer,
        fn_cost=2.5,
        metadata_extra={
            "dataset_source": "kaggle:architsharma01/loan-approval-prediction-dataset",
            "data_nature": "Synthetic Indian high-ticket INR loan & asset-cover dataset",
            "currency": "INR",
            "loan_amount_range_inr": [300000, 39500000],
            "class_mapping": {"0": "Approved / Eligible Profile", "1": "High Risk / Declined Profile"},
            "limitations": (
                "Predicts underwriting eligibility risk (Approved vs Rejected) on synthetic INR "
                "data spanning Rs 3 Lakhs to Rs 3.95 Crores, not post-disbursal repayment default."
            ),
        },
        model_filename="high_ticket_model.joblib",
        bg_filename="high_ticket_shap_background.joblib",
        meta_filename="high_ticket_metadata.json",
    )

    summary = {
        "retail": retail_meta,
        "high_ticket": ht_meta,
    }
    with (OUT_DIR / "training_comparison.json").open("w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)


if __name__ == "__main__":
    main()
