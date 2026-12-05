"""Rich local and global SHAP narrative builder for CrEdEnCe."""

from __future__ import annotations

import math
from typing import Any

import numpy as np

FEATURE_DESCRIPTIONS: dict[str, str] = {
    "cibil_score": "Credit bureau score (300–900) summarizing historical repayment discipline and credit standing.",
    "late_payments_last_12m": "Number of missed or delayed EMI/credit card payments recorded in the past 12 months.",
    "credit_utilization_ratio_pct": "Percentage of available revolving credit limit currently consumed.",
    "foir_pct": "Fixed Obligation to Income Ratio: total monthly EMIs divided by gross monthly income.",
    "loan_to_income_ratio": "Requested loan principal expressed as a multiple of annual income.",
    "estimated_new_emi_inr": "Monthly installment calculated for this requested loan under reducing-balance terms.",
    "estimated_emi_inr": "Estimated monthly EMI for the high-ticket facility at reference benchmark terms.",
    "total_monthly_emi_inr": "Combined monthly debt outflow across existing EMIs plus the proposed new EMI.",
    "existing_emi_monthly_inr": "Current ongoing monthly EMI commitments reported prior to this application.",
    "monthly_income_inr": "Reported monthly household/individual earnings supporting repayment capacity.",
    "annual_income_inr": "Annualized income base computed from monthly earnings.",
    "income_annum": "Reported gross annual income evaluating high-ticket repayment capacity.",
    "loan_amount_requested_inr": "Total INR principal requested by the applicant.",
    "loan_amount": "Requested INR principal for the high-ticket asset facility.",
    "loan_tenure_months": "Duration over which the loan will be amortized in months.",
    "loan_term": "Repayment horizon measured in years.",
    "interest_rate_offered_pct": "Quoted annual interest rate shaping monthly EMI burden.",
    "existing_loans_count": "Count of active concurrent credit lines held by the borrower.",
    "num_credit_inquiries_last_6m": "Recent hard credit pulls in the last 6 months indicating credit-seeking intensity.",
    "bank_account_vintage_years": "Length of banking relationship reflecting financial stability.",
    "loan_purpose": "Intended usage category of the loan (e.g., Education, Medical, Business, Personal).",
    "employment_type": "Income source stability classification (Salaried, Self-Employed, Business Owner).",
    "collateral_provided": "Whether physical or financial security backs the loan request.",
    "city_tier": "Urban classification tier reflecting local economic & living profile.",
    "state": "State of residence included in regional risk calibration.",
    "age": "Applicant age reflecting earning lifecycle stage.",
    "total_assets_inr": "Sum of declared residential, commercial, luxury, and liquid bank assets.",
    "asset_to_loan_ratio": "Asset Coverage Ratio: total declared assets divided by requested loan amount.",
    "residential_assets_value": "Valuation of residential real-estate holdings.",
    "commercial_assets_value": "Valuation of commercial property assets.",
    "luxury_assets_value": "Valuation of luxury and movable high-value assets.",
    "bank_asset_value": "Liquid cash, savings, and deposit balances held in bank accounts.",
    "no_of_dependents": "Number of financial dependents supported by the household income.",
    "education": "Highest academic qualification recorded in the application.",
    "self_employed": "Indicates whether primary income comes from independent business operations.",
    "log_loan_amount": "Log-compressed ticket size capturing non-linear scale sensitivity.",
    "log_monthly_income": "Log-compressed monthly income stabilizing extreme earners.",
    "log_income_annum": "Log-compressed annual income stabilizing high-ticket income tails.",
    # Legacy German Credit engineered & raw attributes
    "checking_account_status": "Balance status of the applicant's existing checking account.",
    "duration_in_month": "Contracted repayment duration in months.",
    "credit_history": "Historical track record of fulfilling past credit obligations.",
    "purpose": "Declared purpose for taking the credit facility.",
    "credit_amount": "Principal amount requested in historical Deutsche Marks (DM).",
    "savings_account_bonds": "Liquidity buffer available in savings accounts or bonds.",
    "employment": "Length of tenure at the applicant's current employer.",
    "installment": "Installment payment burden as a percentage of disposable income.",
    "status_n_sex": "Demographic/marital category present in the 1994 German dataset schema.",
    "other_debtors_guarantors": "Presence of co-applicants or third-party guarantors.",
    "residence": "Years spent at current residential address.",
    "property": "Most valuable collateral/property tier declared by applicant.",
    "age_in_years": "Applicant age in years.",
    "other_installment_plans": "Presence of concurrent installment commitments at banks or stores.",
    "housing": "Housing tenure (rented, owned, or free accommodation).",
    "existing_credits_no": "Count of existing credits currently held at this bank.",
    "job": "Skill and employment tier classification.",
    "liability_responsibles": "Number of dependents legally reliant on the applicant.",
    "telephone": "Whether a registered telephone line is on file.",
    "foreign_worker": "Residency/foreign worker indicator from the 1994 dataset schema.",
    "Age_Group": "Engineered age cohort bracket derived from applicant age.",
    "Loan_Size": "Engineered ticket-size bracket relative to historical distribution.",
    "Credit_Burden_Score": "Engineered composite burden combining amount, duration, and installment rate.",
    "Employment_Stability_Score": "Engineered stability score combining employment length and residence.",
}

_CURRENCY_FIELDS = {
    "loan_amount_requested_inr",
    "loan_amount",
    "monthly_income_inr",
    "annual_income_inr",
    "income_annum",
    "existing_emi_monthly_inr",
    "estimated_new_emi_inr",
    "estimated_emi_inr",
    "total_monthly_emi_inr",
    "total_assets_inr",
    "residential_assets_value",
    "commercial_assets_value",
    "luxury_assets_value",
    "bank_asset_value",
}

_PCT_FIELDS = {
    "credit_utilization_ratio_pct",
    "foir_pct",
    "interest_rate_offered_pct",
}

_RATIO_FIELDS = {
    "loan_to_income_ratio",
    "asset_to_loan_ratio",
}


def format_feature_value(raw_feature: str, value: Any) -> str:
    """Format an applicant raw or engineered feature value for human inspection."""
    if value is None or value == "":
        return "Not provided"
    if isinstance(value, float) and math.isnan(value):
        return "Imputed median"

    if raw_feature in _CURRENCY_FIELDS:
        num = float(value)
        if abs(num) >= 10_000_000:
            compact = f"₹{num / 10_000_000:.2f} Cr"
        elif abs(num) >= 100_000:
            compact = f"₹{num / 100_000:.2f} L"
        else:
            compact = f"₹{num:,.0f}"
        return compact

    if raw_feature in _PCT_FIELDS:
        return f"{float(value):.1f}%"

    if raw_feature in _RATIO_FIELDS:
        return f"{float(value):.2f}×"

    if raw_feature == "credit_amount":
        return f"{float(value):,.0f} DM"

    if raw_feature.startswith("log_"):
        return f"{float(value):.2f}"

    if isinstance(value, (int, np.integer)):
        return f"{int(value)}"

    if isinstance(value, (float, np.floating)):
        if float(value).is_integer():
            return f"{int(value)}"
        return f"{float(value):.2f}"

    return str(value)


def _impact_strength(abs_share_pct: float, contrib: float) -> str:
    if abs(contrib) < 1e-6:
        return "Neutral"
    if abs_share_pct >= 25.0:
        return "Dominant"
    if abs_share_pct >= 12.0:
        return "Strong"
    if abs_share_pct >= 4.0:
        return "Moderate"
    return "Minor"


def _build_plain_reason(
    label: str,
    raw_feature: str,
    formatted_val: str,
    contrib: float,
    abs_share_pct: float,
    scale: str,
    strength: str,
) -> str:
    unit = "log-odds" if scale == "log_odds" else "probability points"
    abs_fmt = f"{abs(contrib):.4f}" if scale == "log_odds" else f"{abs(contrib) * 100:.2f}%"
    signed_fmt = (
        f"{contrib:+.4f}" if scale == "log_odds" else f"{contrib * 100:+.2f}%"
    )
    desc = FEATURE_DESCRIPTIONS.get(
        raw_feature,
        f"Model signal capturing the applicant's {label.lower()} profile.",
    )

    if abs(contrib) < 1e-6:
        return (
            f"Recorded value ({formatted_val}) matched the portfolio expectation cleanly, "
            f"leaving the prediction unchanged (0.0000 {unit}). {desc}"
        )

    if contrib > 0:
        return (
            f"{label} ({formatted_val}) exerted a {strength.lower()} upward risk push of {signed_fmt} "
            f"{unit} ({abs_share_pct:.1f}% of total SHAP force), raising predicted default likelihood "
            f"above the portfolio baseline. Context: {desc}"
        )

    return (
        f"{label} ({formatted_val}) acted as a {strength.lower()} protective cushion, pulling risk "
        f"down by {abs_fmt} ({signed_fmt} {unit}, {abs_share_pct:.1f}% of total SHAP force). "
        f"Context: {desc}"
    )


def enrich_shap_explanation(
    ranked_contributions: list[tuple[str, float]],
    label_map: dict[str, str],
    feature_values: dict[str, Any],
    *,
    base_value: float,
    decision_score: float,
    bad_prob: float,
    threshold: float,
    flagged: bool,
    scale: str,
    model_name: str,
) -> dict[str, Any]:
    """Build enriched per-feature SHAP items plus plain-English executive narrative."""
    total_abs = sum(abs(v) for _, v in ranked_contributions)
    pos_total = sum(v for _, v in ranked_contributions if v > 0)
    neg_total = sum(v for _, v in ranked_contributions if v < 0)
    net_shift = pos_total + neg_total

    all_items: list[dict[str, Any]] = []
    running_score = float(base_value)

    for rank_idx, (raw_feat, val) in enumerate(ranked_contributions, start=1):
        contrib = float(val)
        label = label_map.get(raw_feat, raw_feat.replace("_", " ").title())
        formatted_val = format_feature_value(raw_feat, feature_values.get(raw_feat))
        share = (abs(contrib) / total_abs * 100.0) if total_abs > 1e-12 else 0.0
        strength = _impact_strength(share, contrib)
        running_score += contrib

        if contrib > 0:
            direction = "increases_bad_risk_score"
        elif contrib < 0:
            direction = "decreases_bad_risk_score"
        else:
            direction = "no_effect"

        reason = _build_plain_reason(
            label=label,
            raw_feature=raw_feat,
            formatted_val=formatted_val,
            contrib=contrib,
            abs_share_pct=share,
            scale=scale,
            strength=strength,
        )

        all_items.append(
            {
                "rank": rank_idx,
                "feature": label,
                "raw_feature": raw_feat,
                "input_value": formatted_val,
                "contribution": round(contrib, 6),
                "abs_share_pct": round(share, 2),
                "cumulative_after": round(running_score, 6),
                "impact_strength": strength,
                "direction": direction,
                "description": FEATURE_DESCRIPTIONS.get(raw_feat, ""),
                "plain_reason": reason,
            }
        )

    risk_items = [x for x in all_items if x["contribution"] > 0]
    protective_items = [x for x in all_items if x["contribution"] < 0]
    neutral_items = [x for x in all_items if x["contribution"] == 0]

    risk_force_pct = (pos_total / total_abs * 100.0) if total_abs > 1e-12 else 0.0
    protective_force_pct = (
        abs(neg_total) / total_abs * 100.0 if total_abs > 1e-12 else 0.0
    )

    prob_pct = bad_prob * 100.0
    thresh_pct = threshold * 100.0
    unit_word = "log-odds" if scale == "log_odds" else "probability"

    if flagged:
        verdict_headline = (
            f"Elevated Risk ({prob_pct:.2f}% vs {thresh_pct:.1f}% cutoff) — "
            "Upward risk pressures outweighed protective buffers"
        )
    else:
        verdict_headline = (
            f"Favorable Risk Profile ({prob_pct:.2f}% vs {thresh_pct:.1f}% cutoff) — "
            "Protective strengths kept risk safely below threshold"
        )

    top_risk_driver = risk_items[0]["feature"] if risk_items else None
    top_safe_driver = protective_items[0]["feature"] if protective_items else None

    if scale == "log_odds":
        scale_explainer = (
            f"Because {model_name} is a linear log-odds model, SHAP decomposes the raw margin score "
            f"f(x) = {decision_score:.4f} starting from average portfolio baseline E[f(x)] = {base_value:.4f}. "
            "Negative SHAP contributions pull the curve left toward lower default probability; "
            "positive contributions push it right toward higher risk."
        )
    else:
        scale_explainer = (
            f"Because {model_name} is a 300-tree Random Forest ensemble, TreeExplainer works directly "
            f"on probability space: starting at base expectation {base_value * 100:.2f}%, each feature "
            "adds or subtracts exact percentage points until reaching final predicted risk."
        )

    driver_phrase = (
        f" The strongest protective buffer was {top_safe_driver} ({protective_items[0]['input_value']}), "
        if top_safe_driver
        else " "
    )
    pressure_phrase = (
        f"while primary upward risk came from {top_risk_driver} ({risk_items[0]['input_value']})."
        if top_risk_driver
        else "with minimal upward risk pressure detected."
    )

    executive_summary = (
        f"Starting from the model baseline of {base_value:.4f} ({unit_word}), SHAP evaluated "
        f"{len(all_items)} applicant signals: {len(risk_items)} added {pos_total:+.4f} upward risk "
        f"({risk_force_pct:.1f}% of force) while {len(protective_items)} subtracted {abs(neg_total):.4f} "
        f"downward risk ({protective_force_pct:.1f}% of force), producing a net shift of {net_shift:+.4f} "
        f"and exact final score {decision_score:.4f} ({prob_pct:.2f}% probability).{driver_phrase}{pressure_phrase}"
    )

    if risk_items:
        top_names = ", ".join(
            f"{item['feature']} ({item['input_value']})" for item in risk_items[:2]
        )
        improvement_guidance = (
            f"The primary drivers adding risk to this decision were {top_names}. "
            "Improving those exact metrics (or adjusting loan amount/tenure terms via the simulator) "
            "directly targets the largest positive SHAP weights identified by the model."
        )
    else:
        improvement_guidance = (
            "No modeled feature added positive default pressure for this profile; "
            "maintaining low utilization, zero late payments, and healthy income coverage preserves this tier."
        )

    return {
        "top_contributions": all_items[:10],
        "all_contributions": all_items,
        "shap_narrative": {
            "verdict_headline": verdict_headline,
            "executive_summary": executive_summary,
            "scale_explainer": scale_explainer,
            "positive_total": round(pos_total, 6),
            "negative_total": round(neg_total, 6),
            "net_shift": round(net_shift, 6),
            "total_abs_impact": round(total_abs, 6),
            "risk_force_pct": round(risk_force_pct, 1),
            "protective_force_pct": round(protective_force_pct, 1),
            "risk_drivers_count": len(risk_items),
            "protective_drivers_count": len(protective_items),
            "neutral_count": len(neutral_items),
            "top_risk_bullets": [item["plain_reason"] for item in risk_items[:4]],
            "top_protective_bullets": [
                item["plain_reason"] for item in protective_items[:4]
            ],
            "improvement_guidance": improvement_guidance,
        },
    }


def compute_global_importance_list(
    *,
    estimator: Any,
    model_name: str,
    transformed_feature_names: list[str],
    group_mapper,
    label_map: dict[str, str],
) -> list[dict[str, Any]]:
    """Aggregate trained global model coefficients / tree importances cleanly by feature."""
    grouped_abs: dict[str, float] = {}
    grouped_signed: dict[str, float] = {}

    if hasattr(estimator, "coef_"):
        weights = np.asarray(estimator.coef_).reshape(-1)
        is_linear = True
    elif hasattr(estimator, "feature_importances_"):
        weights = np.asarray(estimator.feature_importances_).reshape(-1)
        is_linear = False
    else:
        return []

    for t_name, w in zip(transformed_feature_names, weights):
        orig = group_mapper(t_name)
        val = float(w)
        grouped_abs[orig] = grouped_abs.get(orig, 0.0) + abs(val)
        grouped_signed[orig] = grouped_signed.get(orig, 0.0) + val

    total_abs = sum(grouped_abs.values()) or 1.0
    ordered = sorted(grouped_abs.items(), key=lambda item: item[1], reverse=True)

    summary = []
    for idx, (raw_feat, mag) in enumerate(ordered[:15], start=1):
        share = mag / total_abs * 100.0
        signed = grouped_signed[raw_feat]
        if is_linear:
            tendency = (
                "Risk-Increasing Tendency"
                if signed > 0
                else ("Protective Tendency" if signed < 0 else "Balanced")
            )
        else:
            tendency = "Non-Linear Tree Split Importance"

        label = label_map.get(raw_feat, raw_feat.replace("_", " ").title())
        summary.append(
            {
                "rank": idx,
                "feature": label,
                "raw_feature": raw_feat,
                "importance_pct": round(share, 2),
                "tendency": tendency,
                "description": FEATURE_DESCRIPTIONS.get(
                    raw_feat,
                    f"Model feature representing {label.lower()}.",
                ),
            }
        )

    return summary
