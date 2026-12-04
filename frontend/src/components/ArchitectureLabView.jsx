import { useRef, useState } from 'react'
import AICoreScene from '../features/architecture-lab/scene/AICoreScene'

const STAGE_INSPECTOR = {
  retail: {
    inputs: {
      title: '01 · Retail & Multi-Purpose Signals (17 Raw Inputs)',
      summary:
        'Accepts CIBIL (300–900), INR monthly income, existing EMIs, utilization %, delinquencies, inquiries, and 8 Indian loan categories (Personal, Education, Vehicle, Business, Home Renovation, etc.).',
      bullets: [
        'Excludes gender, marital_status, applicant_id, and default_risk_score to avoid bias and target leakage.',
        'Missing numerical fields are imputed strictly inside CV folds using training medians.',
      ],
    },
    preprocessing: {
      title: '02 · Feature Engineering & ColumnTransformer (17 → 52 Dims)',
      summary:
        'Computes scale-invariant banking ratios before RobustScaler & OneHotEncoder expand the matrix to 52 model-ready features.',
      bullets: [
        'Engineered ratios: reducing-balance EMI, FOIR %, Loan-to-Income, log1p(loan), log1p(income).',
        'SMOTE oversampling runs strictly inside each training fold (never on test data).',
      ],
    },
    model: {
      title: '03 · LogisticRegression Classifier (indian-retail-default-v1)',
      summary:
        'Selected winner over Random Forest and XGBoost based on 5-fold Stratified CV ROC-AUC + PR-AUC composite score.',
      bullets: [
        'Test ROC-AUC: 86.79% · PR-AUC: 36.97% · Recall: 62.87% · Accuracy: 88.22%.',
        'Cost-sensitive review threshold tuned on out-of-fold predictions (0.70).',
      ],
    },
    output: {
      title: '04A · Calibrated Probability & Manual Underwriting Gate',
      summary:
        'Flags applications exceeding the 70% review threshold for human underwriting rather than issuing automatic rejections.',
      bullets: [
        'Outputs both default risk probability and favorable repayment probability.',
        'Attaches out-of-training-range advisory if loan exceeds ₹15.19 Lakhs.',
      ],
    },
    shap: {
      title: '04B · Exact SHAP LinearExplainer (Reconciliation Error = 0.0)',
      summary:
        'Computes log-odds contributions across all 52 transformed features and aggregates one-hot levels back to human-readable drivers.',
      bullets: [
        'Verifies base_value + sum(SHAP) == decision_score with 0.000000 discrepancy.',
        'Separates risk-increasing factors from protective factors.',
      ],
    },
  },
  high_ticket: {
    inputs: {
      title: '01 · High-Ticket Crore Signals (₹3 Lakhs – ₹3.95 Crores)',
      summary:
        'Evaluates high-value residential, commercial, luxury, and bank asset backing alongside annual income, loan term, and CIBIL score.',
      bullets: [
        'Cleans 28 negative residential asset anomalies and whitespace issues found in raw data.',
        'Supports multi-crore loan amounts via scale-aware ratio engineering.',
      ],
    },
    preprocessing: {
      title: '02 · Asset & LTV Feature Engineering (11 → 20 Dims)',
      summary:
        'Aggregates declared assets, computes Asset-to-Loan Coverage, Loan-to-Income, and 9.5% p.a. long-term FOIR before RobustScaler.',
      bullets: [
        'Total Assets = Residential + Commercial + Luxury + Bank Assets.',
        '20 clean model-ready numerical + categorical features.',
      ],
    },
    model: {
      title: '03 · RandomForest Ensemble (300 Decision Trees)',
      summary:
        'Selected winner on 4,269 Indian high-ticket records, modeling non-linear interactions between CIBIL score, LTI, and asset cover.',
      bullets: [
        'Test ROC-AUC: 100.00% · PR-AUC: 100.00% · F1: 99.85% · Accuracy: 99.88%.',
        'Note: High metric reflects clean synthetic underwriting rules in the source dataset.',
      ],
    },
    output: {
      title: '04A · Eligibility Risk Gate (Threshold 32%)',
      summary:
        'Classifies high-ticket profile risk tiers (Low Risk / Moderate Risk / Elevated Review / High Risk) for human review.',
      bullets: [
        'Measures asset-backed underwriting eligibility rather than post-disbursal NPA history.',
        'Displays full INR Lakhs/Crores breakdown + Asset Coverage multiple.',
      ],
    },
    shap: {
      title: '04B · Exact SHAP TreeExplainer (Probability Scale)',
      summary:
        'Decomposes the 300-tree Random Forest probability into exact per-feature contributions with 0.0 reconciliation error.',
      bullets: [
        'Highlights whether CIBIL score, asset coverage, or LTI drove the prediction.',
        'Auditable log returned directly by POST /explain/indian-high-ticket.',
      ],
    },
  },
  legacy: {
    inputs: {
      title: '01 · Legacy German Credit Inputs (20 Fields · Historical DM)',
      summary:
        'Preserved 1994 Statlog German Credit schema (7 numerical + 13 categorical A-codes) in historical Deutsche Mark units.',
      bullets: [
        'Maintained strictly for backward API compatibility and academic baseline comparison.',
        'Not converted or mislabeled as INR.',
      ],
    },
    preprocessing: {
      title: '02 · Original ColumnTransformer (24 → 71 Dims)',
      summary:
        'Derives Age_Group, Loan_Size, Credit_Burden_Score, and Employment_Stability_Score before SMOTENC (800 → 1,120 train rows).',
      bullets: ['71 transformed columns matching models/credit_risk_model.joblib.'],
    },
    model: {
      title: '03 · LogisticRegression Baseline (credit-risk-v1)',
      summary: 'Your original verified Logistic Regression model preserved untouched on disk.',
      bullets: [
        'Test Accuracy: 80.00% · Recall: 76.67% · ROC-AUC: 80.05%.',
        'Review threshold: 21% (0.21).',
      ],
    },
    output: {
      title: '04A · Legacy Review Gate (POST /predict & POST /explain)',
      summary: 'Preserves exact JSON schema for existing clients.',
      bullets: ['Returns bad_risk_probability, good_risk_probability, and flagged_for_review.'],
    },
    shap: {
      title: '04B · LinearExplainer (800 × 71 Background)',
      summary: 'Groups 71 one-hot columns back to the original 24 features on the log-odds scale.',
      bullets: ['Reconciles base_value + SHAP sum to decision_score.'],
    },
  },
}

function ComparisonTable({ title, subtitle, engineData }) {
  if (!engineData?.all_model_comparison) return null
  const rows = Object.entries(engineData.all_model_comparison)

  return (
    <div className="surface-card comparison-card">
      <div className="card-heading">
        <div>
          <span>{subtitle}</span>
          <h3>{title}</h3>
        </div>
        <span className="pill-badge">ACTIVE · {engineData.selected_model}</span>
      </div>
      <div className="table-scroll">
        <table className="metrics-table">
          <thead>
            <tr>
              <th>Model</th>
              <th>ROC-AUC</th>
              <th>PR-AUC</th>
              <th>Recall</th>
              <th>Precision</th>
              <th>F1 Score</th>
              <th>Accuracy</th>
              <th>Threshold</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([modelName, info]) => {
              const t = info.test
              const isWinner = modelName === engineData.selected_model
              return (
                <tr key={modelName} className={isWinner ? 'winner-row' : ''}>
                  <td>
                    <strong>{modelName}</strong>
                    {isWinner && <span className="winner-tag">ACTIVE</span>}
                  </td>
                  <td className="mono-val">{(t.roc_auc * 100).toFixed(2)}%</td>
                  <td className="mono-val">{(t.pr_auc * 100).toFixed(2)}%</td>
                  <td className="mono-val">{(t.recall * 100).toFixed(2)}%</td>
                  <td className="mono-val">{(t.precision * 100).toFixed(2)}%</td>
                  <td className="mono-val">{(t.f1 * 100).toFixed(2)}%</td>
                  <td className="mono-val">{(t.accuracy * 100).toFixed(2)}%</td>
                  <td className="mono-val">{info.review_threshold}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="table-footnote">
        Source: {engineData.data_nature} · Train: {engineData.training_rows?.toLocaleString('en-IN')} · Test: {engineData.test_rows?.toLocaleString('en-IN')} · Encoded features: {engineData.encoded_feature_count}
      </p>
    </div>
  )
}

export default function ArchitectureLabView({ indianInfo, lastResult }) {
  const [engineMode, setEngineMode] = useState('retail')
  const [selectedStage, setSelectedStage] = useState('model')
  const sceneRef = useRef(null)

  const stageDetail = STAGE_INSPECTOR[engineMode][selectedStage]

  return (
    <section className="page-section">
      <div className="page-heading">
        <span>CrEdEnCe · 3D TOPOLOGY &amp; BENCHMARKS</span>
        <h1>AI Prediction Laboratory &amp; Architecture</h1>
        <p>
          Drag to rotate across any axis, scroll or pinch to zoom, and click any pipeline stage to
          inspect preprocessing, model configuration, and cross-validated benchmarks.
        </p>
      </div>

      <div className="surface-card architecture-full">
        <div className="lab-toolbar">
          <div className="lab-engine-pills">
            <button
              type="button"
              className={engineMode === 'retail' ? 'active' : ''}
              onClick={() => setEngineMode('retail')}
            >
              Retail Engine (LR · 52 dims)
            </button>
            <button
              type="button"
              className={engineMode === 'high_ticket' ? 'active' : ''}
              onClick={() => setEngineMode('high_ticket')}
            >
              Crore Engine (RF · 300 trees)
            </button>
            <button
              type="button"
              className={engineMode === 'legacy' ? 'active' : ''}
              onClick={() => setEngineMode('legacy')}
            >
              Legacy v1 (German · 71 dims)
            </button>
          </div>

          <div className="lab-controls-right">
            <span className="scene-hint">Drag to rotate · Scroll to zoom</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => sceneRef.current?.resetCamera()}
            >
              Reset Camera
            </button>
          </div>
        </div>

        <div className="scene-shell">
          <AICoreScene
            ref={sceneRef}
            engineMode={engineMode}
            selectedStage={selectedStage}
            onSelectStage={setSelectedStage}
            lastResult={lastResult}
          />
        </div>

        <div className="stage-tabs">
          {[
            ['inputs', '01 · Inputs'],
            ['preprocessing', '02 · Preprocessing'],
            ['model', '03 · ML Model'],
            ['output', '04A · Risk Gate'],
            ['shap', '04B · SHAP XAI'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`stage-tab ${selectedStage === key ? 'active' : ''}`}
              onClick={() => setSelectedStage(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="stage-inspector-box">
          <h3>{stageDetail.title}</h3>
          <p>{stageDetail.summary}</p>
          <ul>
            {stageDetail.bullets.map((b, idx) => (
              <li key={idx}>{b}</li>
            ))}
          </ul>
        </div>
      </div>

      {indianInfo && (
        <div className="comparison-stack">
          <ComparisonTable
            title="Indian Retail & Multi-Purpose Default Engine (25,000 rows)"
            subtitle="BENCHMARK 01 · ₹25K – ₹15.19 LAKHS"
            engineData={indianInfo.retail}
          />
          <ComparisonTable
            title="Indian High-Ticket & Crore Asset Eligibility Engine (4,269 rows)"
            subtitle="BENCHMARK 02 · ₹3 LAKHS – ₹3.95 CRORES"
            engineData={indianInfo.high_ticket}
          />
        </div>
      )}

      <div className="bottom-notice">
        <span>ⓘ</span>
        <p>
          The 3D topology visualizes the active pipeline architecture; comparison tables reflect
          verified 20% untouched test-set evaluations recorded during training.
        </p>
      </div>
    </section>
  )
}
