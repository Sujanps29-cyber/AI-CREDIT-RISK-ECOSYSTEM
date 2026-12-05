import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { API_BASE } from '../data/formConfigs'

function buildClientFallback(result) {
  const contribs = result?.all_contributions?.length
    ? result.all_contributions
    : result?.top_contributions || []
  const totalAbs = contribs.reduce((s, c) => s + Math.abs(Number(c.contribution) || 0), 0) || 1
  const baseVal = Number(result?.base_value ?? 0)
  const decisionScore = Number(result?.decision_score ?? 0)
  const scale = result?.explanation_scale || 'log_odds'

  let running = baseVal
  const enrichedList = contribs.map((item, idx) => {
    const val = Number(item.contribution) || 0
    running += val
    const share = item.abs_share_pct ?? Number(((Math.abs(val) / totalAbs) * 100).toFixed(1))
    const inputVal = item.input_value || 'Recorded'
    const unit = scale === 'log_odds' ? 'log-odds' : 'probability'
    const fallbackReason =
      item.plain_reason ||
      (val > 0
        ? `${item.feature} pushed the model toward higher risk by +${val.toFixed(4)} ${unit} (${share}% of SHAP weight).`
        : val < 0
          ? `${item.feature} reduced predicted risk by ${Math.abs(val).toFixed(4)} ${unit} (${share}% of SHAP weight).`
          : `${item.feature} had negligible impact relative to the baseline.`)

    return {
      rank: item.rank || idx + 1,
      feature: item.feature,
      raw_feature: item.raw_feature || item.feature,
      input_value: inputVal,
      contribution: val,
      abs_share_pct: share,
      cumulative_after: item.cumulative_after ?? Number(running.toFixed(6)),
      impact_strength: item.impact_strength || (share >= 20 ? 'Dominant' : share >= 10 ? 'Strong' : 'Moderate'),
      direction: item.direction,
      description: item.description || '',
      plain_reason: fallbackReason,
    }
  })

  if (result?.shap_narrative) {
    return { items: enrichedList, narrative: result.shap_narrative }
  }

  const posTotal = enrichedList.filter(i => i.contribution > 0).reduce((s, i) => s + i.contribution, 0)
  const negTotal = enrichedList.filter(i => i.contribution < 0).reduce((s, i) => s + i.contribution, 0)
  const riskItems = enrichedList.filter(i => i.contribution > 0)
  const safeItems = enrichedList.filter(i => i.contribution < 0)
  const probPct = Number(result?.bad_risk_probability ?? 0) * 100
  const threshPct = Number(result?.review_threshold ?? 0.21) * 100

  return {
    items: enrichedList,
    narrative: {
      verdict_headline: result?.flagged_for_review
        ? `Manual Review Recommended (${probPct.toFixed(2)}% vs ${threshPct.toFixed(1)}% cutoff)`
        : `Within Cutoff (${probPct.toFixed(2)}% vs ${threshPct.toFixed(1)}% cutoff)`,
      executive_summary: `Starting from baseline ${baseVal.toFixed(4)}, ${riskItems.length} risk factors added +${posTotal.toFixed(4)} while ${safeItems.length} protective factors subtracted ${Math.abs(negTotal).toFixed(4)}, yielding model score ${decisionScore.toFixed(4)} (${probPct.toFixed(2)}% default probability).`,
      scale_explainer:
        scale === 'log_odds'
          ? 'Contributions are expressed on the exact additive log-odds scale before logistic sigmoid mapping.'
          : 'Contributions are computed directly on probability space via SHAP TreeExplainer.',
      positive_total: posTotal,
      negative_total: negTotal,
      net_shift: posTotal + negTotal,
      total_abs_impact: totalAbs,
      risk_force_pct: Number(((posTotal / totalAbs) * 100).toFixed(1)),
      protective_force_pct: Number(((Math.abs(negTotal) / totalAbs) * 100).toFixed(1)),
      risk_drivers_count: riskItems.length,
      protective_drivers_count: safeItems.length,
      neutral_count: enrichedList.length - riskItems.length - safeItems.length,
      improvement_guidance:
        riskItems.length > 0
          ? `Top positive risk pressure came from ${riskItems[0].feature}. Improving that driver lowers the positive SHAP shift.`
          : 'No factor created positive upward default pressure.',
    },
  }
}

function CumulativeShapSvg({ items, baseValue, finalScore, selectedIdx, onSelectIdx }) {
  const steps = useMemo(() => {
    const slice = items.slice(0, 10)
    const points = [{ label: 'Baseline E[f(x)]', value: baseValue, delta: 0, idx: -1 }]
    let acc = baseValue
    slice.forEach((item, idx) => {
      acc += Number(item.contribution) || 0
      points.push({
        label: item.feature,
        value: acc,
        delta: Number(item.contribution) || 0,
        idx,
      })
    })
    return points
  }, [items, baseValue])

  const w = 780
  const h = 230
  const padL = 56
  const padR = 26
  const padT = 26
  const padB = 34

  const vals = steps.map(s => s.value).concat([baseValue, finalScore])
  const minVal = Math.min(...vals)
  const maxVal = Math.max(...vals)
  const span = Math.max(0.25, maxVal - minVal)
  const yMin = minVal - span * 0.16
  const yMax = maxVal + span * 0.16

  const xPos = i => padL + (i / Math.max(1, steps.length - 1)) * (w - padL - padR)
  const yPos = v => padT + (1 - (v - yMin) / (yMax - yMin)) * (h - padT - padB)

  const pathD = steps
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xPos(i).toFixed(1)} ${yPos(pt.value).toFixed(1)}`)
    .join(' ')

  return (
    <div className="shap-svg-container">
      <svg viewBox={`0 0 ${w} ${h}`} className="shap-path-svg" role="img" aria-label="Cumulative SHAP path">
        <line
          x1={padL}
          x2={w - padR}
          y1={yPos(baseValue)}
          y2={yPos(baseValue)}
          stroke="rgba(212, 168, 83, 0.45)"
          strokeDasharray="4 4"
        />
        <text x={8} y={yPos(baseValue) + 4} fill="#d4a853" fontSize="10" fontFamily="JetBrains Mono">
          Base
        </text>

        {steps.map((pt, i) => {
          if (i === 0) return null
          const prev = steps[i - 1]
          const x1 = xPos(i - 1)
          const x2 = xPos(i)
          const y1 = yPos(prev.value)
          const y2 = yPos(pt.value)
          const color = pt.delta >= 0 ? '#f87171' : '#34d399'
          return (
            <line
              key={`seg-${i}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
            />
          )
        })}

        <path d={pathD} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1" />

        {steps.map((pt, i) => {
          const cx = xPos(i)
          const cy = yPos(pt.value)
          const isSelected = pt.idx === selectedIdx
          const dotColor = i === 0 ? '#d4a853' : pt.delta >= 0 ? '#f87171' : '#34d399'
          return (
            <g
              key={`node-${i}`}
              className="shap-svg-node"
              onClick={() => pt.idx >= 0 && onSelectIdx(pt.idx)}
            >
              <circle
                cx={cx}
                cy={cy}
                r={isSelected ? 7.5 : 5}
                fill={dotColor}
                stroke="#07080a"
                strokeWidth="2"
              />
              <text
                x={cx}
                y={h - 10}
                textAnchor="middle"
                fill={isSelected ? '#f4f4f5' : '#71717a'}
                fontSize="10"
                fontFamily="JetBrains Mono"
              >
                {i === 0 ? 'E[f]' : `#${i}`}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

export default function ShapExplainerView({
  result,
  history = [],
  onSelectAssessment,
  onRunAssessment,
}) {
  const [activeTab, setActiveTab] = useState(result ? 'story' : 'global')
  const [globalData, setGlobalData] = useState(null)
  const [globalEngine, setGlobalEngine] = useState('retail')
  const [featureFilter, setFeatureFilter] = useState('all')
  const [featureSearch, setFeatureSearch] = useState('')
  const [selectedStepIdx, setSelectedStepIdx] = useState(0)
  const [copiedNote, setCopiedNote] = useState(false)

  useEffect(() => {
    fetch(`${API_BASE}/shap/global-summary`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data?.engines) setGlobalData(data.engines)
      })
      .catch(() => {})
  }, [])

  const { items, narrative } = useMemo(
    () => (result ? buildClientFallback(result) : { items: [], narrative: null }),
    [result],
  )

  const riskItems = useMemo(() => items.filter(i => i.contribution > 0), [items])
  const protectiveItems = useMemo(() => items.filter(i => i.contribution < 0), [items])

  const filteredItems = useMemo(() => {
    const q = featureSearch.trim().toLowerCase()
    return items.filter(item => {
      if (featureFilter === 'risk' && item.contribution <= 0) return false
      if (featureFilter === 'protective' && item.contribution >= 0) return false
      if (!q) return true
      return (
        item.feature.toLowerCase().includes(q) ||
        String(item.input_value).toLowerCase().includes(q) ||
        item.plain_reason.toLowerCase().includes(q)
      )
    })
  }, [items, featureFilter, featureSearch])

  const badPct = (Number(result?.bad_risk_probability ?? 0) * 100).toFixed(2)
  const threshPct = (Number(result?.review_threshold ?? 0.21) * 100).toFixed(1)
  const activeStep = items[selectedStepIdx] || items[0]
  const currentGlobal = globalData?.[globalEngine]

  function handleCopyExplanation() {
    if (!result || !narrative) return
    const lines = [
      `CrEdEnCe SHAP Explainability Report`,
      `Model: ${result.model_version} (${result.selected_model || 'ML'})`,
      `Predicted Risk Probability: ${badPct}% (Threshold: ${threshPct}%)`,
      `Verdict: ${narrative.verdict_headline}`,
      ``,
      `Why the model predicted this score:`,
      narrative.executive_summary,
      ``,
      `Top Contributing Drivers:`,
      ...items.slice(0, 8).map(
        i =>
          `#${i.rank} ${i.feature} [${i.input_value}] -> ${i.contribution >= 0 ? '+' : ''}${i.contribution.toFixed(4)} (${i.abs_share_pct}%): ${i.plain_reason}`,
      ),
      ``,
      `Guidance: ${narrative.improvement_guidance}`,
    ]
    navigator.clipboard?.writeText(lines.join('\n')).then(() => {
      setCopiedNote(true)
      window.setTimeout(() => setCopiedNote(false), 2200)
    })
  }

  return (
    <motion.section
      className="page-section shap-studio-section"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="shap-studio-header">
        <div className="page-heading" style={{ marginBottom: 0 }}>
          <span>CrEdEnCe · DEDICATED SHAP INTELLIGENCE STUDIO</span>
          <h1>SHAP Full Explanation &amp; Reasoning</h1>
          <p>
            Crystal-clear, human-readable explanations of every feature, mathematical baseline
            shift, and global model logic behind every CrEdEnCe credit prediction.
          </p>
        </div>

        <div className="shap-header-controls">
          {history.length > 0 && (
            <select
              className="shap-history-select"
              aria-label="Load saved MongoDB assessment into SHAP studio"
              value={result?.assessment_id || ''}
              onChange={e => {
                const chosen = history.find(h => h.id === e.target.value)
                if (chosen) {
                  onSelectAssessment(chosen)
                  setSelectedStepIdx(0)
                  setActiveTab('story')
                }
              }}
            >
              <option value="" disabled>
                Switch saved assessment ({history.length})…
              </option>
              {history.map(item => (
                <option key={item.id} value={item.id}>
                  {item.product} · {item.amount} ({(Number(item.probability) * 100).toFixed(1)}%)
                </option>
              ))}
            </select>
          )}
          {result && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyExplanation}>
              {copiedNote ? '✓ Copied Summary' : 'Copy Explanation Text'}
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm" onClick={onRunAssessment}>
            ＋ Run New Assessment
          </button>
        </div>
      </div>

      {/* Studio Sub-Navigation */}
      <div className="shap-subnav">
        <button
          type="button"
          className={activeTab === 'story' ? 'active' : ''}
          onClick={() => setActiveTab('story')}
        >
          1. Decision Story &amp; Plain Reasons
        </button>
        <button
          type="button"
          className={activeTab === 'matrix' ? 'active' : ''}
          onClick={() => setActiveTab('matrix')}
        >
          2. Cumulative Path &amp; Every Feature ({items.length})
        </button>
        <button
          type="button"
          className={activeTab === 'global' ? 'active' : ''}
          onClick={() => setActiveTab('global')}
        >
          3. How Models Think (Global SHAP DNA)
        </button>
      </div>

      {/* Empty prompt if viewing local tabs without an assessment */}
      {!result && activeTab !== 'global' ? (
        <div className="surface-card empty-card">
          <h3>No active assessment selected yet</h3>
          <p>
            Run a Retail, Crore, or Legacy credit check—or pick any saved record from your Ledger—to
            unlock full local SHAP narrative explanations. Meanwhile, explore{' '}
            <b>3. How Models Think (Global SHAP DNA)</b>.
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
            <button type="button" className="btn btn-primary" onClick={onRunAssessment}>
              Run Credit Assessment
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setActiveTab('global')}>
              View Global SHAP DNA
            </button>
          </div>
        </div>
      ) : null}

      {/* TAB 1: DECISION STORY, EQUATION BRIDGE, TUG-OF-WAR & CRYSTAL-CLEAR CARDS */}
      {result && narrative && activeTab === 'story' && (
        <div className="shap-tab-stack">
          {/* Narrative Verdict Hero */}
          <div className={`surface-card shap-story-hero ${result.flagged_for_review ? 'is-flagged' : 'is-clear'}`}>
            <div className="shap-story-top">
              <div>
                <span className="card-tag">WHY DID THE MODEL PREDICT {badPct}% RISK?</span>
                <h2>{narrative.verdict_headline}</h2>
              </div>
              <div className="shap-verdict-pills">
                <span className="meta-chip">{result.model_version}</span>
                <span className={`meta-chip ${result.flagged_for_review ? 'chip-warn' : 'chip-ok'}`}>
                  {result.risk_tier || (result.flagged_for_review ? 'Review Flagged' : 'Low Risk')}
                </span>
              </div>
            </div>
            <p className="shap-executive-copy">{narrative.executive_summary}</p>
            <p className="shap-scale-copy">{narrative.scale_explainer}</p>
          </div>

          {/* 4-Step Mathematical Equation Bridge */}
          <div className="shap-bridge-grid">
            <div className="surface-card shap-bridge-card">
              <span>STEP 1 · PORTFOLIO BASELINE E[f(x)]</span>
              <strong className="mono-val inr-highlight">
                {Number(result.base_value ?? 0).toFixed(4)}
              </strong>
              <small>Average starting score before inspecting this applicant</small>
            </div>
            <div className="surface-card shap-bridge-card">
              <span>STEP 2 · + RISK PRESSURES ({narrative.risk_drivers_count} factors)</span>
              <strong className="mono-val text-rose">
                +{Number(narrative.positive_total).toFixed(4)}
              </strong>
              <small>Cumulative upward shift from risk-increasing features</small>
            </div>
            <div className="surface-card shap-bridge-card">
              <span>STEP 3 · − SAFETY CUSHIONS ({narrative.protective_drivers_count} factors)</span>
              <strong className="mono-val text-emerald">
                {Number(narrative.negative_total).toFixed(4)}
              </strong>
              <small>Cumulative downward cushion from protective strengths</small>
            </div>
            <div className="surface-card shap-bridge-card highlight-step">
              <span>STEP 4 · = FINAL OUTPUT f(x) → PROBABILITY</span>
              <strong className="mono-val cyan-text">
                {Number(result.decision_score ?? 0).toFixed(4)} ({badPct}%)
              </strong>
              <small>
                Exact zero-drift proof: ε = {Number(result.reconciliation_error ?? 0).toFixed(6)}
              </small>
            </div>
          </div>

          {/* Tug-of-War Balance Bar */}
          <div className="surface-card shap-tug-card">
            <div className="card-heading" style={{ marginBottom: 12 }}>
              <div>
                <span>SHAP FORCE BALANCE (TUG-OF-WAR)</span>
                <h3>Protective Strengths vs. Risk Pressures</h3>
              </div>
              <span className="pill-badge">
                NET SHIFT: {narrative.net_shift >= 0 ? '+' : ''}
                {Number(narrative.net_shift).toFixed(4)}
              </span>
            </div>

            <div className="tug-labels">
              <span className="text-emerald">
                ◀ Protective Pull: {narrative.protective_force_pct}% ({Math.abs(narrative.negative_total).toFixed(4)})
              </span>
              <span className="text-rose">
                Risk Push: {narrative.risk_force_pct}% (+{Number(narrative.positive_total).toFixed(4)}) ▶
              </span>
            </div>
            <div className="tug-bar-track">
              <div
                className="tug-fill-protective"
                style={{ width: `${Math.max(4, narrative.protective_force_pct)}%` }}
              />
              <div
                className="tug-fill-risk"
                style={{ width: `${Math.max(4, narrative.risk_force_pct)}%` }}
              />
            </div>
          </div>

          {/* Crystal-Clear Plain-English Columns */}
          <div className="shap-dual-columns">
            <div className="surface-card shap-column-card">
              <div className="card-heading">
                <div>
                  <span className="text-rose">INCREASES PREDICTED RISK</span>
                  <h3>Top Factors Pushing Risk Up ({riskItems.length})</h3>
                </div>
              </div>
              {riskItems.length === 0 ? (
                <p className="muted-copy">
                  Zero features pushed default risk upward for this applicant.
                </p>
              ) : (
                <div className="reason-card-list">
                  {riskItems.slice(0, 6).map(item => (
                    <article className="reason-card is-risk" key={item.raw_feature}>
                      <div className="reason-card-head">
                        <div className="reason-title-group">
                          <span className="reason-rank">#{item.rank}</span>
                          <strong>{item.feature}</strong>
                        </div>
                        <span className="reason-impact text-rose mono-val">
                          +{item.contribution.toFixed(4)} ({item.abs_share_pct}%)
                        </span>
                      </div>
                      <div className="reason-input-chip">
                        Applicant Value: <b className="mono-val">{item.input_value}</b> ·{' '}
                        <em>{item.impact_strength} impact</em>
                      </div>
                      <p>{item.plain_reason}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>

            <div className="surface-card shap-column-card">
              <div className="card-heading">
                <div>
                  <span className="text-emerald">REDUCES PREDICTED RISK</span>
                  <h3>Top Protective Cushions ({protectiveItems.length})</h3>
                </div>
              </div>
              {protectiveItems.length === 0 ? (
                <p className="muted-copy">
                  No strong downward protective cushions outweighed risk on this run.
                </p>
              ) : (
                <div className="reason-card-list">
                  {protectiveItems.slice(0, 6).map(item => (
                    <article className="reason-card is-safe" key={item.raw_feature}>
                      <div className="reason-card-head">
                        <div className="reason-title-group">
                          <span className="reason-rank">#{item.rank}</span>
                          <strong>{item.feature}</strong>
                        </div>
                        <span className="reason-impact text-emerald mono-val">
                          {item.contribution.toFixed(4)} ({item.abs_share_pct}%)
                        </span>
                      </div>
                      <div className="reason-input-chip">
                        Applicant Value: <b className="mono-val">{item.input_value}</b> ·{' '}
                        <em>{item.impact_strength} impact</em>
                      </div>
                      <p>{item.plain_reason}</p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actionable Model-Guided Takeaway */}
          <div className="surface-card shap-guidance-box">
            <span className="card-tag gold-tag">SHAP-DERIVED IMPROVEMENT INSIGHT</span>
            <h3>What Would Most Lower Predicted Risk?</h3>
            <p>{narrative.improvement_guidance}</p>
          </div>
        </div>
      )}

      {/* TAB 2: CUMULATIVE STEP-BY-STEP PATH & ALL FEATURES */}
      {result && narrative && activeTab === 'matrix' && (
        <div className="shap-tab-stack">
          <div className="surface-card">
            <div className="card-heading">
              <div>
                <span>INTERACTIVE CUMULATIVE BRIDGE</span>
                <h3>Step-by-Step Score Progression (Baseline → Final Score)</h3>
              </div>
              <span className="pill-badge">Click any node (#1–#10)</span>
            </div>

            <CumulativeShapSvg
              items={items}
              baseValue={Number(result.base_value ?? 0)}
              finalScore={Number(result.decision_score ?? 0)}
              selectedIdx={selectedStepIdx}
              onSelectIdx={setSelectedStepIdx}
            />

            {activeStep && (
              <div className="step-inspector-banner">
                <div>
                  <span className="mono-val">
                    STEP #{activeStep.rank} · {activeStep.feature} ({activeStep.input_value})
                  </span>
                  <p>{activeStep.plain_reason}</p>
                </div>
                <div className="step-inspector-nums mono-val">
                  <strong className={activeStep.contribution > 0 ? 'text-rose' : 'text-emerald'}>
                    {activeStep.contribution > 0 ? '+' : ''}
                    {activeStep.contribution.toFixed(4)}
                  </strong>
                  <small>Running score: {Number(activeStep.cumulative_after).toFixed(4)}</small>
                </div>
              </div>
            )}
          </div>

          <div className="surface-card">
            <div className="card-heading">
              <div>
                <span>COMPLETE FEATURE AUDIT ({items.length} SIGNALS)</span>
                <h3>Every Single SHAP Feature Contribution</h3>
              </div>
              <div className="shap-filter-controls">
                <input
                  type="text"
                  className="shap-search-input"
                  placeholder="Search feature, value, or reason…"
                  value={featureSearch}
                  onChange={e => setFeatureSearch(e.target.value)}
                />
                <div className="shap-filter-pills">
                  <button
                    type="button"
                    className={featureFilter === 'all' ? 'active' : ''}
                    onClick={() => setFeatureFilter('all')}
                  >
                    All ({items.length})
                  </button>
                  <button
                    type="button"
                    className={featureFilter === 'risk' ? 'active' : ''}
                    onClick={() => setFeatureFilter('risk')}
                  >
                    Risk ({riskItems.length})
                  </button>
                  <button
                    type="button"
                    className={featureFilter === 'protective' ? 'active' : ''}
                    onClick={() => setFeatureFilter('protective')}
                  >
                    Protective ({protectiveItems.length})
                  </button>
                </div>
              </div>
            </div>

            <div className="table-scroll">
              <table className="metrics-table shap-full-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Feature</th>
                    <th>Applicant Value</th>
                    <th>SHAP Shift</th>
                    <th>Weight Share</th>
                    <th>Plain-English Explanation</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map(item => (
                    <tr key={item.raw_feature}>
                      <td className="mono-val">{item.rank}</td>
                      <td>
                        <strong>{item.feature}</strong>
                        <div className="table-subtext">{item.impact_strength}</div>
                      </td>
                      <td className="mono-val inr-highlight">{item.input_value}</td>
                      <td
                        className={`mono-val ${
                          item.contribution > 0
                            ? 'text-rose'
                            : item.contribution < 0
                              ? 'text-emerald'
                              : ''
                        }`}
                      >
                        {item.contribution > 0 ? '+' : ''}
                        {item.contribution.toFixed(4)}
                      </td>
                      <td className="mono-val">{item.abs_share_pct}%</td>
                      <td className="shap-table-reason">{item.plain_reason}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GLOBAL MODEL DNA + EDUCATIONAL GUIDE */}
      {activeTab === 'global' && (
        <div className="shap-tab-stack">
          <div className="surface-card shap-edu-banner">
            <span className="card-tag">SHAPLEY ADDITIVE EXPLANATIONS · GAME THEORY XAI</span>
            <h2>How CrEdEnCe Uses SHAP to Explain Credit Decisions</h2>
            <div className="shap-edu-grid">
              <div>
                <strong>1. Fair Credit Attribution</strong>
                <p>
                  Adapted from Nobel-winning cooperative game theory (Lloyd Shapley), SHAP treats
                  every applicant field (CIBIL, FOIR, assets, income) as a team player contributing
                  exact positive or negative weight toward the final score.
                </p>
              </div>
              <div>
                <strong>2. Exact Mathematical Zero-Drift Proof</strong>
                <p>
                  For every prediction, CrEdEnCe guarantees{' '}
                  <code className="mono-val">Base E[f(x)] + Σ φᵢ = Final Model Output f(x)</code>.
                  Nothing is approximated or hidden behind black-box guesses.
                </p>
              </div>
              <div>
                <strong>3. Local + Global Transparency</strong>
                <p>
                  While <b>Local SHAP</b> explains why one specific borrower received their exact
                  score, <b>Global Weights</b> below show what each trained ML model prioritizes
                  across the entire training dataset.
                </p>
              </div>
            </div>
          </div>

          <div className="surface-card">
            <div className="card-heading">
              <div>
                <span>GLOBAL MODEL FEATURE IMPORTANCE</span>
                <h3>What the Trained Models Prioritize Overall</h3>
              </div>
              <div className="shap-filter-pills">
                <button
                  type="button"
                  className={globalEngine === 'retail' ? 'active' : ''}
                  onClick={() => setGlobalEngine('retail')}
                >
                  Retail INR (LR)
                </button>
                <button
                  type="button"
                  className={globalEngine === 'high_ticket' ? 'active' : ''}
                  onClick={() => setGlobalEngine('high_ticket')}
                >
                  Crore Assets (RF)
                </button>
                <button
                  type="button"
                  className={globalEngine === 'legacy' ? 'active' : ''}
                  onClick={() => setGlobalEngine('legacy')}
                >
                  Legacy v1 (German)
                </button>
              </div>
            </div>

            {!currentGlobal ? (
              <p className="muted-copy">Loading trained model global feature weights…</p>
            ) : (
              <>
                <p className="muted-copy" style={{ marginBottom: 16 }}>
                  Engine: <b>{currentGlobal.model_version}</b> ({currentGlobal.selected_model}) ·
                  Weights extracted directly from the live trained estimator on disk.
                </p>
                <div className="global-feature-list">
                  {currentGlobal.features.map(f => (
                    <div className="global-feature-row" key={f.raw_feature}>
                      <div className="global-feat-head">
                        <div>
                          <span className="reason-rank">#{f.rank}</span>
                          <strong>{f.feature}</strong>
                          <small className="global-tendency">{f.tendency}</small>
                        </div>
                        <strong className="mono-val cyan-text">{f.importance_pct}%</strong>
                      </div>
                      <div className="contribution-track">
                        <div
                          className="global-bar-fill"
                          style={{
                            width: `${Math.min(100, (f.importance_pct / Math.max(1, currentGlobal.features[0]?.importance_pct || 25)) * 100)}%`,
                          }}
                        />
                      </div>
                      <p className="global-feat-desc">{f.description}</p>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </motion.section>
  )
}
