"""Shared data cleaning and domain feature engineering for Indian credit models."""

from __future__ import annotations

import numpy as np
import pandas as pd
from sklearn.base import BaseEstimator, TransformerMixin


RETAIL_BASE_NUMERICAL = [
    "age",
    "bank_account_vintage_years",
    "monthly_income_inr",
    "existing_loans_count",
    "existing_emi_monthly_inr",
    "credit_utilization_ratio_pct",
    "num_credit_inquiries_last_6m",
    "late_payments_last_12m",
    "loan_amount_requested_inr",
    "loan_tenure_months",
    "cibil_score",
    "interest_rate_offered_pct",
]

RETAIL_ENGINEERED_NUMERICAL = [
    "annual_income_inr",
    "estimated_new_emi_inr",
    "total_monthly_emi_inr",
    "foir_pct",
    "loan_to_income_ratio",
    "log_loan_amount",
    "log_monthly_income",
]

RETAIL_NUMERICAL_FEATURES = RETAIL_BASE_NUMERICAL + RETAIL_ENGINEERED_NUMERICAL

RETAIL_CATEGORICAL_FEATURES = [
    "city_tier",
    "state",
    "employment_type",
    "loan_purpose",
    "collateral_provided",
]


HIGH_TICKET_BASE_NUMERICAL = [
    "no_of_dependents",
    "income_annum",
    "loan_amount",
    "loan_term",
    "cibil_score",
    "residential_assets_value",
    "commercial_assets_value",
    "luxury_assets_value",
    "bank_asset_value",
]

HIGH_TICKET_ENGINEERED_NUMERICAL = [
    "total_assets_inr",
    "asset_to_loan_ratio",
    "loan_to_income_ratio",
    "estimated_emi_inr",
    "foir_pct",
    "log_loan_amount",
    "log_income_annum",
]

HIGH_TICKET_NUMERICAL_FEATURES = (
    HIGH_TICKET_BASE_NUMERICAL + HIGH_TICKET_ENGINEERED_NUMERICAL
)

HIGH_TICKET_CATEGORICAL_FEATURES = [
    "education",
    "self_employed",
]


def compute_reducing_emi(
    principal: np.ndarray | pd.Series | float,
    annual_rate_pct: np.ndarray | pd.Series | float,
    tenure_months: np.ndarray | pd.Series | float,
) -> np.ndarray:
    """Compute standard monthly EMI using the reducing-balance formula."""
    p = np.asarray(principal, dtype=float)
    n = np.maximum(np.asarray(tenure_months, dtype=float), 1.0)
    r = np.maximum(np.asarray(annual_rate_pct, dtype=float), 0.0) / 1200.0
    factor = np.power(1.0 + r, n)
    emi = np.where(r > 0, p * r * factor / np.maximum(factor - 1.0, 1e-9), p / n)
    return emi


class RetailFeatureEngineer(BaseEstimator, TransformerMixin):
    """Impute base retail gaps using training medians and add banking ratios."""

    def fit(self, X: pd.DataFrame, y=None):
        df = X.copy()
        self.medians_ = {
            col: float(df[col].median())
            for col in RETAIL_BASE_NUMERICAL
            if col in df.columns
        }
        self.modes_ = {
            col: str(df[col].mode(dropna=True).iloc[0])
            for col in RETAIL_CATEGORICAL_FEATURES
            if col in df.columns and not df[col].mode(dropna=True).empty
        }
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy()
        for col, med in self.medians_.items():
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(med)
        for col, mode_val in self.modes_.items():
            df[col] = df[col].astype(str).str.strip().replace({"nan": mode_val, "": mode_val})

        df["monthly_income_inr"] = np.maximum(df["monthly_income_inr"], 1.0)
        df["existing_emi_monthly_inr"] = np.maximum(df["existing_emi_monthly_inr"], 0.0)
        df["loan_amount_requested_inr"] = np.maximum(df["loan_amount_requested_inr"], 1.0)
        df["loan_tenure_months"] = np.maximum(df["loan_tenure_months"], 1.0)

        df["annual_income_inr"] = df["monthly_income_inr"] * 12.0
        df["estimated_new_emi_inr"] = compute_reducing_emi(
            df["loan_amount_requested_inr"],
            df["interest_rate_offered_pct"],
            df["loan_tenure_months"],
        )
        df["total_monthly_emi_inr"] = (
            df["existing_emi_monthly_inr"] + df["estimated_new_emi_inr"]
        )
        df["foir_pct"] = np.clip(
            (df["total_monthly_emi_inr"] / df["monthly_income_inr"]) * 100.0,
            0.0,
            500.0,
        )
        df["loan_to_income_ratio"] = np.clip(
            df["loan_amount_requested_inr"] / df["annual_income_inr"],
            0.0,
            50.0,
        )
        df["log_loan_amount"] = np.log1p(df["loan_amount_requested_inr"])
        df["log_monthly_income"] = np.log1p(df["monthly_income_inr"])

        ordered = RETAIL_NUMERICAL_FEATURES + RETAIL_CATEGORICAL_FEATURES
        return df[ordered]


class HighTicketFeatureEngineer(BaseEstimator, TransformerMixin):
    """Clean high-ticket INR records and derive LTV/asset/FOIR features."""

    def fit(self, X: pd.DataFrame, y=None):
        df = X.copy()
        df.columns = df.columns.str.strip()
        self.medians_ = {
            col: float(pd.to_numeric(df[col], errors="coerce").median())
            for col in HIGH_TICKET_BASE_NUMERICAL
            if col in df.columns
        }
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy()
        df.columns = df.columns.str.strip()
        for col, med in self.medians_.items():
            df[col] = pd.to_numeric(df[col], errors="coerce").fillna(med)
        for col in HIGH_TICKET_CATEGORICAL_FEATURES:
            df[col] = df[col].astype(str).str.strip()

        # Clip negative residential asset anomalies identified during EDA
        for asset_col in [
            "residential_assets_value",
            "commercial_assets_value",
            "luxury_assets_value",
            "bank_asset_value",
        ]:
            df[asset_col] = np.maximum(df[asset_col], 0.0)

        df["income_annum"] = np.maximum(df["income_annum"], 1.0)
        df["loan_amount"] = np.maximum(df["loan_amount"], 1.0)
        df["loan_term"] = np.maximum(df["loan_term"], 1.0)

        df["total_assets_inr"] = (
            df["residential_assets_value"]
            + df["commercial_assets_value"]
            + df["luxury_assets_value"]
            + df["bank_asset_value"]
        )
        df["asset_to_loan_ratio"] = np.clip(
            df["total_assets_inr"] / df["loan_amount"],
            0.0,
            50.0,
        )
        df["loan_to_income_ratio"] = np.clip(
            df["loan_amount"] / df["income_annum"],
            0.0,
            50.0,
        )
        # Estimate standard 9.5% p.a. Indian long-term asset-backed EMI
        df["estimated_emi_inr"] = compute_reducing_emi(
            df["loan_amount"],
            9.5,
            df["loan_term"] * 12.0,
        )
        monthly_income = df["income_annum"] / 12.0
        df["foir_pct"] = np.clip(
            (df["estimated_emi_inr"] / np.maximum(monthly_income, 1.0)) * 100.0,
            0.0,
            500.0,
        )
        df["log_loan_amount"] = np.log1p(df["loan_amount"])
        df["log_income_annum"] = np.log1p(df["income_annum"])

        ordered = HIGH_TICKET_NUMERICAL_FEATURES + HIGH_TICKET_CATEGORICAL_FEATURES
        return df[ordered]
