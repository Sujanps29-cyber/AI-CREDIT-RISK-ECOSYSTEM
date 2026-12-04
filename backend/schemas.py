
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ApplicantInput(BaseModel):
    """Validate the original applicant details received by the API."""

    model_config = ConfigDict(extra="forbid")

    # Numerical features from the original dataset
    duration_in_month: int = Field(gt=0, le=72)
    credit_amount: float = Field(gt=0, le=20000)
    installment: int = Field(ge=1, le=4)
    residence: int = Field(ge=1, le=4)
    age_in_years: int = Field(ge=18, le=100)
    existing_credits_no: int = Field(ge=1, le=4)
    liability_responsibles: int = Field(ge=1, le=2)

    # Categorical features from the original dataset
    checking_account_status: Literal["A11", "A12", "A13", "A14"]
    credit_history: Literal["A30", "A31", "A32", "A33", "A34"]
    purpose: Literal[
        "A40", "A41", "A410", "A42", "A43",
        "A44", "A45", "A46", "A47", "A48", "A49"
    ]
    savings_account_bonds: Literal["A61", "A62", "A63", "A64", "A65"]
    employment: Literal["A71", "A72", "A73", "A74", "A75"]
    status_n_sex: Literal["A91", "A92", "A93", "A94", "A95"]
    other_debtors_guarantors: Literal["A101", "A102", "A103"]
    property: Literal["A121", "A122", "A123", "A124"]
    other_installment_plans: Literal["A141", "A142", "A143"]
    housing: Literal["A151", "A152", "A153"]
    job: Literal["A171", "A172", "A173", "A174"]
    telephone: Literal["A191", "A192"]
    foreign_worker: Literal["A201", "A202"]


IndianState = Literal[
    "Andhra Pradesh",
    "Bihar",
    "Delhi NCR",
    "Gujarat",
    "Haryana",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Punjab",
    "Rajasthan",
    "Tamil Nadu",
    "Telangana",
    "Uttar Pradesh",
    "West Bengal",
]


class IndianRetailInput(BaseModel):
    """Validate Indian retail & multi-purpose loan applications (INR)."""

    model_config = ConfigDict(extra="forbid")

    age: int = Field(ge=18, le=80)
    bank_account_vintage_years: float = Field(ge=0, le=60)
    monthly_income_inr: float = Field(gt=0, le=50000000)
    existing_loans_count: int = Field(ge=0, le=30)
    existing_emi_monthly_inr: float = Field(ge=0, le=50000000)
    credit_utilization_ratio_pct: float = Field(ge=0, le=100)
    num_credit_inquiries_last_6m: int = Field(ge=0, le=50)
    late_payments_last_12m: int = Field(ge=0, le=50)
    loan_amount_requested_inr: float = Field(ge=5000, le=50000000)
    loan_tenure_months: int = Field(ge=3, le=360)
    cibil_score: int = Field(ge=300, le=900)
    interest_rate_offered_pct: float = Field(ge=4.0, le=45.0)
    city_tier: Literal["Tier 1", "Tier 2", "Tier 3"]
    state: IndianState
    employment_type: Literal[
        "Salaried - Private",
        "Salaried - Government",
        "Salaried - PSU",
        "Self-Employed Professional",
        "Business Owner",
    ]
    loan_purpose: Literal[
        "Personal Expense",
        "Wedding",
        "Home Renovation",
        "Medical Emergency",
        "Vehicle Purchase",
        "Debt Consolidation",
        "Education",
        "Business Expansion",
    ]
    collateral_provided: Literal["Yes", "No"]


class IndianHighTicketInput(BaseModel):
    """Validate Indian high-ticket & crore-scale asset-backed applications (INR)."""

    model_config = ConfigDict(extra="forbid")

    no_of_dependents: int = Field(ge=0, le=15)
    education: Literal["Graduate", "Not Graduate"]
    self_employed: Literal["Yes", "No"]
    income_annum: float = Field(gt=0, le=500000000)
    loan_amount: float = Field(ge=10000, le=500000000)
    loan_term: int = Field(ge=1, le=30)
    cibil_score: int = Field(ge=300, le=900)
    residential_assets_value: float = Field(ge=0, le=1000000000)
    commercial_assets_value: float = Field(ge=0, le=1000000000)
    luxury_assets_value: float = Field(ge=0, le=1000000000)
    bank_asset_value: float = Field(ge=0, le=1000000000)


class UserRegisterInput(BaseModel):
    """Validate user account registration payloads."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(min_length=2, max_length=80)
    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    role: Literal[
        "Credit Risk Analyst",
        "Senior Underwriter",
        "AI / ML Researcher",
        "Capstone Reviewer",
    ] = "Credit Risk Analyst"


class UserLoginInput(BaseModel):
    """Validate user sign-in payloads."""

    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=5, max_length=120)
    password: str = Field(min_length=1, max_length=128)
