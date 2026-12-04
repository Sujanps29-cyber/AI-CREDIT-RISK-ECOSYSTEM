export const API_BASE = 'http://127.0.0.1:8000'

export function formatINR(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || value === '') return ''
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num)
}

export function formatIndianCompact(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num <= 0) return ''
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)} K`
  return `₹${num.toFixed(0)}`
}

export const ENGINES = [
  {
    id: 'indian-retail',
    badge: 'RETAIL · ₹25K – ₹15L+',
    title: 'Indian Retail & Multi-Purpose',
    subtitle: 'Personal, Education, Vehicle, Business Expansion & Home Renovation',
    endpoint: '/explain/indian-retail',
    currency: 'INR',
    accent: 'cyan',
    notice:
      'Trained on 25,000 simulated Indian CIBIL retail records (₹25,000 – ₹15.19 Lakhs). Excludes gender, marital status, and leakage scores. Experimental decision-support prototype.',
  },
  {
    id: 'indian-high-ticket',
    badge: 'HIGH-TICKET · ₹3L – ₹3.95 Cr+',
    title: 'Indian Crore & Asset-Backed',
    subtitle: 'High-value Home, Commercial & Asset-Backed Credit up to Crores',
    endpoint: '/explain/indian-high-ticket',
    currency: 'INR',
    accent: 'gold',
    notice:
      'Trained on 4,269 synthetic Indian high-ticket records (₹3 Lakhs – ₹3.95 Crores) measuring underwriting eligibility risk using CIBIL score, annual income, and declared assets.',
  },
  {
    id: 'legacy-german',
    badge: 'LEGACY · HISTORICAL DM',
    title: 'Original Prototype (credit-risk-v1)',
    subtitle: 'Preserved German Credit (1994) 20-field Logistic Regression baseline',
    endpoint: '/explain',
    currency: 'DM',
    accent: 'violet',
    notice:
      'Experimental prototype trained on the historical Statlog German Credit Dataset (1994). Credit amounts use historical Deutsche Mark (DM) units — NOT INR.',
  },
]

export const RETAIL_INITIAL = {
  loan_purpose: '',
  loan_amount_requested_inr: '',
  loan_tenure_months: '',
  interest_rate_offered_pct: '',
  monthly_income_inr: '',
  existing_emi_monthly_inr: '',
  cibil_score: '',
  credit_utilization_ratio_pct: '',
  existing_loans_count: '',
  late_payments_last_12m: '',
  num_credit_inquiries_last_6m: '',
  bank_account_vintage_years: '',
  age: '',
  employment_type: '',
  collateral_provided: '',
  city_tier: '',
  state: '',
}

export const RETAIL_FIELDS = [
  {
    section: '01 / LOAN REQUEST & PRODUCT',
    title: 'Loan structure (INR)',
    fields: [
      {
        name: 'loan_purpose',
        label: 'Loan product / purpose',
        type: 'select',
        placeholder: 'Select Indian loan category',
        options: [
          ['Personal Expense', 'Personal Loan (General Expense)'],
          ['Home Renovation', 'Home Renovation / Improvement'],
          ['Education', 'Education Loan'],
          ['Vehicle Purchase', 'Vehicle / Auto Loan'],
          ['Business Expansion', 'Business / MSME Expansion'],
          ['Medical Emergency', 'Medical Emergency Loan'],
          ['Wedding', 'Wedding / Family Event'],
          ['Debt Consolidation', 'Debt Consolidation'],
        ],
      },
      {
        name: 'loan_amount_requested_inr',
        label: 'Requested loan amount (INR)',
        type: 'number',
        min: 5000,
        max: 50000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 450000 (₹4.5 Lakhs)',
      },
      {
        name: 'loan_tenure_months',
        label: 'Loan tenure (months)',
        type: 'number',
        min: 3,
        max: 360,
        step: 1,
        placeholder: 'e.g. 36 months',
      },
      {
        name: 'interest_rate_offered_pct',
        label: 'Interest rate (% p.a.)',
        type: 'number',
        min: 4,
        max: 45,
        step: '0.1',
        placeholder: 'e.g. 12.5%',
      },
      {
        name: 'collateral_provided',
        label: 'Collateral / security provided',
        type: 'select',
        placeholder: 'Select collateral status',
        options: [
          ['No', 'Unsecured (No collateral)'],
          ['Yes', 'Secured (Collateral provided)'],
        ],
      },
    ],
  },
  {
    section: '02 / INCOME & OBLIGATIONS',
    title: 'Borrower cashflow & banking stability',
    fields: [
      {
        name: 'monthly_income_inr',
        label: 'Net monthly income (INR)',
        type: 'number',
        min: 1000,
        max: 50000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 85000',
      },
      {
        name: 'existing_emi_monthly_inr',
        label: 'Existing monthly EMIs (INR)',
        type: 'number',
        min: 0,
        max: 50000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 12000 (enter 0 if none)',
      },
      {
        name: 'employment_type',
        label: 'Employment profile',
        type: 'select',
        placeholder: 'Choose employment type',
        options: [
          ['Salaried - Private', 'Salaried — Private Sector'],
          ['Salaried - Government', 'Salaried — Government'],
          ['Salaried - PSU', 'Salaried — PSU'],
          ['Self-Employed Professional', 'Self-Employed Professional'],
          ['Business Owner', 'Business Owner / Proprietor'],
        ],
      },
      {
        name: 'bank_account_vintage_years',
        label: 'Primary bank account vintage (years)',
        type: 'number',
        min: 0,
        max: 60,
        step: '0.5',
        placeholder: 'e.g. 6 years',
      },
      {
        name: 'age',
        label: 'Applicant age (years)',
        type: 'number',
        min: 18,
        max: 80,
        step: 1,
        placeholder: 'e.g. 31',
      },
      {
        name: 'city_tier',
        label: 'City tier',
        type: 'select',
        placeholder: 'Choose city tier',
        options: [
          ['Tier 1', 'Tier 1 (Metro)'],
          ['Tier 2', 'Tier 2 (Emerging Urban)'],
          ['Tier 3', 'Tier 3 (Semi-Urban / Rural)'],
        ],
      },
      {
        name: 'state',
        label: 'State / region',
        type: 'select',
        placeholder: 'Choose Indian state',
        options: [
          'Andhra Pradesh',
          'Bihar',
          'Delhi NCR',
          'Gujarat',
          'Haryana',
          'Karnataka',
          'Kerala',
          'Madhya Pradesh',
          'Maharashtra',
          'Punjab',
          'Rajasthan',
          'Tamil Nadu',
          'Telangana',
          'Uttar Pradesh',
          'West Bengal',
        ].map(s => [s, s]),
      },
    ],
  },
  {
    section: '03 / CIBIL & CREDIT BUREAU PROFILE',
    title: 'Bureau history & utilization',
    fields: [
      {
        name: 'cibil_score',
        label: 'CIBIL score (300–900)',
        type: 'number',
        min: 300,
        max: 900,
        step: 1,
        placeholder: 'e.g. 765',
      },
      {
        name: 'credit_utilization_ratio_pct',
        label: 'Credit utilization ratio (%)',
        type: 'number',
        min: 0,
        max: 100,
        step: '0.1',
        placeholder: 'e.g. 28.5%',
      },
      {
        name: 'existing_loans_count',
        label: 'Active existing loans',
        type: 'number',
        min: 0,
        max: 30,
        step: 1,
        placeholder: 'e.g. 1',
      },
      {
        name: 'late_payments_last_12m',
        label: 'Late payments (last 12 months)',
        type: 'number',
        min: 0,
        max: 50,
        step: 1,
        placeholder: 'e.g. 0',
      },
      {
        name: 'num_credit_inquiries_last_6m',
        label: 'Hard credit inquiries (last 6 months)',
        type: 'number',
        min: 0,
        max: 50,
        step: 1,
        placeholder: 'e.g. 1',
      },
    ],
  },
]

export const HIGH_TICKET_INITIAL = {
  loan_amount: '',
  loan_term: '',
  income_annum: '',
  cibil_score: '',
  no_of_dependents: '',
  education: '',
  self_employed: '',
  residential_assets_value: '',
  commercial_assets_value: '',
  luxury_assets_value: '',
  bank_asset_value: '',
}

export const HIGH_TICKET_FIELDS = [
  {
    section: '01 / HIGH-TICKET FACILITY (LAKHS TO CRORES)',
    title: 'Loan & borrower profile',
    fields: [
      {
        name: 'loan_amount',
        label: 'Requested loan amount (INR)',
        type: 'number',
        min: 10000,
        max: 500000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 25000000 (₹2.50 Crores)',
      },
      {
        name: 'loan_term',
        label: 'Loan tenure (years)',
        type: 'number',
        min: 1,
        max: 30,
        step: 1,
        placeholder: 'e.g. 15 years',
      },
      {
        name: 'income_annum',
        label: 'Annual income (INR)',
        type: 'number',
        min: 10000,
        max: 500000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 6500000 (₹65 Lakhs)',
      },
      {
        name: 'cibil_score',
        label: 'CIBIL score (300–900)',
        type: 'number',
        min: 300,
        max: 900,
        step: 1,
        placeholder: 'e.g. 785',
      },
      {
        name: 'no_of_dependents',
        label: 'Number of dependents',
        type: 'number',
        min: 0,
        max: 15,
        step: 1,
        placeholder: 'e.g. 2',
      },
      {
        name: 'education',
        label: 'Education level',
        type: 'select',
        placeholder: 'Select education qualification',
        options: [
          ['Graduate', 'Graduate'],
          ['Not Graduate', 'Not Graduate'],
        ],
      },
      {
        name: 'self_employed',
        label: 'Self-employed / business',
        type: 'select',
        placeholder: 'Select employment category',
        options: [
          ['No', 'No (Salaried)'],
          ['Yes', 'Yes (Self-Employed / Business)'],
        ],
      },
    ],
  },
  {
    section: '02 / COLLATERAL & ASSET PORTFOLIO (INR)',
    title: 'Asset backing & liquidity',
    fields: [
      {
        name: 'residential_assets_value',
        label: 'Residential property value (INR)',
        type: 'number',
        min: 0,
        max: 1000000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 32000000 (₹3.20 Cr)',
      },
      {
        name: 'commercial_assets_value',
        label: 'Commercial property value (INR)',
        type: 'number',
        min: 0,
        max: 1000000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 8000000 (₹80 Lakhs)',
      },
      {
        name: 'luxury_assets_value',
        label: 'Luxury / vehicle / gold assets (INR)',
        type: 'number',
        min: 0,
        max: 1000000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 4500000 (₹45 Lakhs)',
      },
      {
        name: 'bank_asset_value',
        label: 'Bank & liquid savings (INR)',
        type: 'number',
        min: 0,
        max: 1000000000,
        step: 'any',
        currencyHint: true,
        placeholder: 'e.g. 6000000 (₹60 Lakhs)',
      },
    ],
  },
]

export const LEGACY_INITIAL = {
  duration_in_month: '',
  credit_amount: '',
  installment: '',
  residence: '',
  age_in_years: '',
  existing_credits_no: '',
  liability_responsibles: '',
  checking_account_status: '',
  credit_history: '',
  purpose: '',
  savings_account_bonds: '',
  employment: '',
  status_n_sex: '',
  other_debtors_guarantors: '',
  property: '',
  other_installment_plans: '',
  housing: '',
  job: '',
  telephone: '',
  foreign_worker: '',
}

export const LEGACY_NUMERIC = [
  ['duration_in_month', 'Loan duration (months)', 'Enter duration in months (1–72)', 1, 72],
  ['credit_amount', 'Credit amount (Historical DM — NOT INR)', 'Enter DM amount (1–20000)', 0.01, 20000],
  ['installment', 'Installment rate (% of income tier 1–4)', 'Enter tier 1 to 4', 1, 4],
  ['residence', 'Years at current residence (1–4)', 'Enter 1 to 4', 1, 4],
  ['age_in_years', 'Applicant age (years)', 'Enter age (18–100)', 18, 100],
  ['existing_credits_no', 'Existing credits at bank (1–4)', 'Enter 1 to 4', 1, 4],
  ['liability_responsibles', 'Maintenance dependents (1–2)', 'Enter 1 or 2', 1, 2],
]

export const LEGACY_CATEGORIES = [
  ['checking_account_status', 'Checking account status', [
    ['A11', 'Overdrawn / negative balance'],
    ['A12', 'Low balance (below 200 DM)'],
    ['A13', '200 DM or more / regular salary'],
    ['A14', 'No checking account'],
  ], 'Choose checking account status'],
  ['credit_history', 'Credit history', [
    ['A30', 'No credits / all credits paid'],
    ['A31', 'All credits paid at this bank'],
    ['A32', 'Existing credits paid on time'],
    ['A33', 'Payment delays in the past'],
    ['A34', 'Critical account / other credits'],
  ], 'Choose credit history'],
  ['purpose', 'Loan purpose', [
    ['A40', 'New car'], ['A41', 'Used car'], ['A42', 'Furniture / equipment'],
    ['A43', 'Radio / television'], ['A44', 'Domestic appliances'], ['A45', 'Repairs'],
    ['A46', 'Education'], ['A47', 'Vacation'], ['A48', 'Retraining'],
    ['A49', 'Business'], ['A410', 'Other'],
  ], 'Choose loan purpose'],
  ['savings_account_bonds', 'Savings account / bonds', [
    ['A61', 'Below 100 DM'], ['A62', '100–500 DM'], ['A63', '500–1,000 DM'],
    ['A64', '1,000 DM or more'], ['A65', 'Unknown / no savings account'],
  ], 'Choose savings range'],
  ['employment', 'Employment duration', [
    ['A71', 'Unemployed'], ['A72', 'Less than 1 year'], ['A73', '1–4 years'],
    ['A74', '4–7 years'], ['A75', '7 years or more'],
  ], 'Choose employment duration'],
  ['status_n_sex', 'Personal status / sex category', [
    ['A91', 'Male: divorced / separated'], ['A92', 'Female: divorced / separated / married'],
    ['A93', 'Male: single'], ['A94', 'Male: married / widowed'], ['A95', 'Female: single'],
  ], 'Choose dataset category'],
  ['other_debtors_guarantors', 'Other debtors / guarantors', [
    ['A101', 'None'], ['A102', 'Co-applicant'], ['A103', 'Guarantor'],
  ], 'Choose debtor / guarantor status'],
  ['property', 'Property', [
    ['A121', 'Real estate'], ['A122', 'Building savings / life insurance'],
    ['A123', 'Car or other property'], ['A124', 'Unknown / no property'],
  ], 'Choose property category'],
  ['other_installment_plans', 'Other installment plans', [
    ['A141', 'Bank'], ['A142', 'Stores'], ['A143', 'None'],
  ], 'Choose installment plan'],
  ['housing', 'Housing', [
    ['A151', 'Rent'], ['A152', 'Own home'], ['A153', 'Free housing'],
  ], 'Choose housing status'],
  ['job', 'Job category', [
    ['A171', 'Unemployed / unskilled non-resident'], ['A172', 'Unskilled resident'],
    ['A173', 'Skilled employee / official'], ['A174', 'Management / self-employed / highly qualified'],
  ], 'Choose job category'],
  ['telephone', 'Telephone', [
    ['A191', 'No telephone'], ['A192', 'Registered telephone'],
  ], 'Choose telephone status'],
  ['foreign_worker', 'Foreign worker category', [
    ['A201', 'Yes'], ['A202', 'No'],
  ], 'Choose dataset category'],
]
