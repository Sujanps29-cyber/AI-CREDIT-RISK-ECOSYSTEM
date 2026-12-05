import { useState } from 'react'
import { motion } from 'framer-motion'
import { formatINR, formatIndianCompact } from '../data/formConfigs'

function ProbabilityArc({ value, threshold, flagged }) {
  const pct = Math.max(0, Math.min(100, value * 100))
  const threshPct = Math.max(0, Math.min(100, threshold * 100))
  const radius = 84
  const circumference = Math.PI * radius
  const dashOffset = circumference - (pct / 100) * circumference

  return (
    <div className="arc-gauge-wrap">
      <svg viewBox="0 0 210 120" className="arc-gauge-svg" aria-label="Risk probability gauge">
        <path
          d="M 21 104 A 84 84 0 0 1 189 104"
          fill="none"
          stroke="rgba(255,255,255,0.08)"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M 21 104 A 84 84 0 0 1 189 104"
          fill="none"
          stroke={flagged ? '#d4a853' : '#38bdf8'}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.65s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="arc-gauge-center">
        <span className={`tier-badge ${flagged ? 'tier-warn' : 'tier-safe'}`}>
          {flagged ? 'REVIEW FLAGGED' : 'BELOW THRESHOLD'}
        </span>
        <div className="arc-pct">
          {pct.toFixed(2)}
          <small>%</small>
        </div>
        <span className="arc-caption">Threshold: {threshPct.toFixed(1)}%</span>
      </div>
    </div>
  )
}

function calcEmi(principal, annualRate, months) {
  const r = annualRate / 1200
  if (r <= 0) return principal / months
  const f = Math.pow(1 + r, months)
  return (principal * r * f) / (f - 1)
}

export default function RiskResultsView({ result, onNewAssessment, onOpenShapStudio }) {
  const bad = Number(result?.bad_risk_probability ?? 0)
  const good = Number(result?.good_risk_probability ?? 0)
  const threshold = Number(result?.review_threshold ?? 0.21)
  const contributions = result?.top_contributions ?? []
  const maxAbs = Math.max(
    0.05,
    ...contributions.map(item => Math.abs(Number(item.contribution) || 0)),
  )
  const derived = result?.derived_metrics
  const isINR = result?.currency === 'INR'

  const [simRate, setSimRate] = useState(11.5)
  const [simMonths, setSimMonths] = useState(60)

  const simPrincipal = Number(derived?.loan_amount_inr || 0)
  const simEmi = simPrincipal > 0 ? calcEmi(simPrincipal, simRate, simMonths) : 0
  const simTotalPay = simEmi * simMonths
  const simInterest = Math.max(0, simTotalPay - simPrincipal)

  function handleExportJSON() {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `credence-audit-${result.model_version || 'report'}-${Date.now()}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <motion.div
      className="results-shell"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="result-actions">
        <div className="result-meta-chips">
          <span className="meta-chip">MODEL · {result.model_version}</span>
          {result.selected_model && <span className="meta-chip">{result.selected_model}</span>}
          <span className="meta-chip">
            {isINR ? 'CURRENCY · INR (₹)' : 'LEGACY · HISTORICAL DM'}
          </span>
          {result.risk_tier && (
            <span className={`meta-chip ${result.flagged_for_review ? 'chip-warn' : 'chip-ok'}`}>
              {result.risk_tier.toUpperCase()}
            </span>
          )}
        </div>
        <div className="result-btn-group">
          {onOpenShapStudio && (
            <button type="button" className="btn btn-primary" onClick={onOpenShapStudio}>
              ⬡ Open Full SHAP Studio →
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={handleExportJSON}>
            Export Audit JSON
          </button>
          <button type="button" className="btn btn-secondary" onClick={onNewAssessment}>
            ＋ New Assessment
          </button>
        </div>
      </div>

      {result.shap_narrative && (
        <div className="surface-card shap-summary-callout">
          <div className="shap-callout-body">
            <span className="card-tag">CRYSTAL-CLEAR AI REASONING (SHAP)</span>
            <strong>{result.shap_narrative.verdict_headline}</strong>
            <p>{result.shap_narrative.executive_summary}</p>
          </div>
          {onOpenShapStudio && (
            <button type="button" className="btn btn-primary btn-sm" onClick={onOpenShapStudio}>
              Read Full Story &amp; All {result.all_contributions?.length || ''} Drivers →
            </button>
          )}
        </div>
      )}

      {derived?.out_of_training_range && (
        <div className="notice">
          <strong>Scale Advisory — Outside Retail Training Range</strong>
          <span>
            Requested amount ({formatINR(derived.loan_amount_inr)}) exceeds this engine&apos;s
            training range ({formatIndianCompact(derived.training_loan_range_inr[0])} –{' '}
            {formatIndianCompact(derived.training_loan_range_inr[1])}). For ₹3L – ₹3.95 Cr loans,
            also run the <b>Indian Crore &amp; Asset-Backed Engine</b>.
          </span>
        </div>
      )}

      {derived && (
        <div className="derived-kpi-strip">
          <div className="kpi-pill">
            <span>REQUESTED AMOUNT</span>
            <strong className="inr-highlight">{formatIndianCompact(derived.loan_amount_inr)}</strong>
            <small>{formatINR(derived.loan_amount_inr)}</small>
          </div>
          <div className="kpi-pill">
            <span>ESTIMATED MONTHLY EMI</span>
            <strong className="inr-highlight">{formatINR(derived.estimated_emi_inr)}</strong>
            <small>Reducing balance estimate</small>
          </div>
          <div className="kpi-pill">
            <span>FOIR (EMI / INCOME)</span>
            <strong>{Number(derived.foir_pct).toFixed(1)}%</strong>
            <small>Fixed obligation ratio</small>
          </div>
          <div className="kpi-pill">
            <span>LOAN-TO-INCOME</span>
            <strong>{Number(derived.loan_to_income_ratio).toFixed(2)}×</strong>
            <small>Annual income multiple</small>
          </div>
          {derived.asset_to_loan_ratio !== undefined && (
            <div className="kpi-pill">
              <span>ASSET COVERAGE</span>
              <strong>{Number(derived.asset_to_loan_ratio).toFixed(2)}×</strong>
              <small>{formatIndianCompact(derived.total_assets_inr)} total assets</small>
            </div>
          )}
        </div>
      )}

      <div className="result-grid">
        <div className="surface-card probability-panel">
          <span className="panel-eyebrow">PREDICTED RISK PROBABILITY</span>
          <ProbabilityArc
            value={bad}
            threshold={threshold}
            flagged={Boolean(result.flagged_for_review)}
          />

          <div className="dual-probabilities">
            <div>
              <span>Risk / Review Probability</span>
              <strong className="text-rose">{(bad * 100).toFixed(2)}%</strong>
            </div>
            <div>
              <span>Favorable / Repay Probability</span>
              <strong className="text-emerald">{(good * 100).toFixed(2)}%</strong>
            </div>
          </div>

          <div className={`decision-banner ${result.flagged_for_review ? 'review' : 'clear'}`}>
            <b>{result.flagged_for_review ? '!' : '✓'}</b>
            <div>
              <strong>
                {result.flagged_for_review
                  ? 'Flagged for manual underwriting review'
                  : 'Below configured review threshold'}
              </strong>
              <p>{result.message}</p>
            </div>
          </div>

          {result.data_nature && (
            <div className="result-detail">
              <span>Dataset context</span>
              <strong>{result.data_nature}</strong>
            </div>
          )}
          <div className="result-detail">
            <span>Review threshold</span>
            <strong>{(threshold * 100).toFixed(1)}%</strong>
          </div>
        </div>

        <div className="surface-card verification-panel">
          <span className="panel-eyebrow">EXPLAINABLE AI · MATHEMATICAL AUDIT</span>
          <h3>SHAP Additivity Verification</h3>
          <p className="muted-copy">
            Verifies that the sum of individual SHAP feature contributions plus the baseline
            reconciles cleanly with the model&apos;s raw output.
          </p>

          <div className="verification-value">
            <span>Explanation scale</span>
            <strong className="mono-val">
              {(result.explanation_scale || 'log_odds').replace('_', ' ')}
            </strong>
          </div>
          <div className="verification-value">
            <span>Model decision score</span>
            <strong className="mono-val">{Number(result.decision_score ?? 0).toFixed(5)}</strong>
          </div>
          <div className="verification-value">
            <span>SHAP base value</span>
            <strong className="mono-val">{Number(result.base_value ?? 0).toFixed(5)}</strong>
          </div>
          <div className="verification-value">
            <span>Contribution sum</span>
            <strong className="mono-val">
              {Number(result.shap_contribution_sum ?? 0).toFixed(5)}
            </strong>
          </div>
          <div className="verification-value">
            <span>Reconciliation error</span>
            <strong className="mono-val success-text">
              {Number(result.reconciliation_error ?? 0).toFixed(6)}
            </strong>
          </div>

          <div className="shap-note">
            {result.explanation_note ||
              'Positive SHAP values increase predicted risk; negative values reduce it. Explanations reflect learned model behavior, not causal proof.'}
          </div>
        </div>
      </div>

      {isINR && simPrincipal > 0 && (
        <div className="surface-card simulator-card">
          <div className="card-heading">
            <div>
              <span>REPAYMENT SENSITIVITY</span>
              <h3>What-If EMI &amp; Interest Simulator ({formatIndianCompact(simPrincipal)})</h3>
            </div>
            <span className="pill-badge">CALCULATOR</span>
          </div>
          <div className="simulator-grid">
            <div className="sim-sliders">
              <label className="sim-slider-row">
                <div>
                  <span>Interest Rate (% p.a.)</span>
                  <strong className="mono-val">{simRate.toFixed(1)}%</strong>
                </div>
                <input
                  type="range"
                  min="6.5"
                  max="28"
                  step="0.5"
                  value={simRate}
                  onChange={e => setSimRate(Number(e.target.value))}
                />
              </label>
              <label className="sim-slider-row">
                <div>
                  <span>Repayment Tenure (Months)</span>
                  <strong className="mono-val">
                    {simMonths} mo ({(simMonths / 12).toFixed(1)} yrs)
                  </strong>
                </div>
                <input
                  type="range"
                  min="6"
                  max="360"
                  step="6"
                  value={simMonths}
                  onChange={e => setSimMonths(Number(e.target.value))}
                />
              </label>
            </div>
            <div className="sim-outputs">
              <div>
                <span>SIMULATED EMI / MONTH</span>
                <strong className="inr-highlight">{formatINR(simEmi)}</strong>
              </div>
              <div>
                <span>TOTAL INTEREST COST</span>
                <strong>{formatIndianCompact(simInterest)}</strong>
              </div>
              <div>
                <span>TOTAL REPAYMENT</span>
                <strong>{formatIndianCompact(simTotalPay)}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="surface-card contributions-card">
        <div className="card-heading">
          <div>
            <span>FEATURE ATTRIBUTION BREAKDOWN</span>
            <h3>Top Contributing Risk &amp; Protective Factors</h3>
          </div>
          <span className="pill-badge">
            SHAP · {(result.explanation_scale || 'log_odds').toUpperCase()}
          </span>
        </div>

        {contributions.length === 0 ? (
          <p className="muted-copy">No SHAP contribution data was returned by the API.</p>
        ) : (
          <div className="shap-list">
            {contributions.map((item, index) => {
              const val = Number(item.contribution)
              const positive = val > 0
              const width = Math.min(100, (Math.abs(val) / maxAbs) * 100)
              return (
                <div className="contribution-row" key={`${item.feature}-${index}`}>
                  <div className="contribution-head">
                    <span className="contrib-name">
                      <b>#{index + 1}</b> {item.feature}
                    </span>
                    <strong className={positive ? 'positive' : 'negative'}>
                      {positive ? '+' : ''}
                      {val.toFixed(4)}
                    </strong>
                  </div>
                  <div className="contribution-track">
                    <div
                      className={positive ? 'positive-bar' : 'negative-bar'}
                      style={{ width: `${Math.max(3, width)}%` }}
                    />
                  </div>
                  <small>
                    {positive
                      ? 'Increases predicted risk score'
                      : 'Decreases predicted risk score'}
                  </small>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </motion.div>
  )
}
