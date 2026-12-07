import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import './App.css'
import {
  API_BASE,
  ENGINES,
  HIGH_TICKET_FIELDS,
  HIGH_TICKET_INITIAL,
  LEGACY_CATEGORIES,
  LEGACY_INITIAL,
  LEGACY_NUMERIC,
  RETAIL_FIELDS,
  RETAIL_INITIAL,
  formatINR,
  formatIndianCompact,
} from './data/formConfigs'
import { AuthView, LandingView } from './components/AuthLandingViews'
import WorkspaceBackdrop from './components/WorkspaceBackdrop'
import RiskResultsView from './components/RiskResultsView'
import ShapExplainerView from './components/ShapExplainerView'
import ArchitectureLabView from './components/ArchitectureLabView'

const navigation = [
  { id: 'dashboard', icon: '◈', label: 'Overview', group: 'WORKSPACE' },
  { id: 'assessment', icon: '＋', label: 'New Assessment', group: 'WORKSPACE', tag: 'INR' },
  { id: 'architecture', icon: '❖', label: '3D AI Lab & Metrics', group: 'INTELLIGENCE' },
  { id: 'results', icon: '✦', label: 'Risk & SHAP Insights', group: 'INTELLIGENCE' },
  { id: 'shap', icon: '⬡', label: 'SHAP Explainer Studio', group: 'INTELLIGENCE', tag: 'XAI' },
  { id: 'history', icon: '◷', label: 'Assessment Ledger', group: 'INTELLIGENCE' },
]

function computeMonthlyEMI(principal, annualRate, months) {
  const p = Number(principal)
  const r = Number(annualRate) / 1200
  const n = Number(months)
  if (!p || !n || p <= 0 || n <= 0) return null
  if (!r || r <= 0) return p / n
  const f = Math.pow(1 + r, n)
  return (p * r * f) / (f - 1)
}

function clearStoredAuth() {
  try {
    localStorage.removeItem('credence_auth_token')
    localStorage.removeItem('credence_user_session')
  } catch {
    // Ignore storage issues
  }
}

function readStoredToken() {
  try {
    return localStorage.getItem('credence_auth_token') || ''
  } catch {
    return ''
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem('credence_user_session')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function App() {
  const [authToken, setAuthToken] = useState(readStoredToken)
  const [userSession, setUserSession] = useState(readStoredUser)
  const [verifyingSession, setVerifyingSession] = useState(() => Boolean(readStoredToken()))
  const [screen, setScreen] = useState(() => (readStoredToken() ? 'workspace' : 'landing'))
  const [authMode, setAuthMode] = useState('login')

  const [page, setPage] = useState('dashboard')
  const [engineId, setEngineId] = useState('indian-retail')
  const [retailForm, setRetailForm] = useState(RETAIL_INITIAL)
  const [highTicketForm, setHighTicketForm] = useState(HIGH_TICKET_INITIAL)
  const [legacyForm, setLegacyForm] = useState(LEGACY_INITIAL)

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState([])
  const [health, setHealth] = useState(null)
  const [indianInfo, setIndianInfo] = useState(null)

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setHealth(data)
      })
      .catch(() => {})

    fetch(`${API_BASE}/indian/model-info`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => {
        if (data) setIndianInfo(data)
      })
      .catch(() => {})
  }, [])

  async function loadAssessments(token) {
    if (!token) return
    try {
      const res = await fetch(`${API_BASE}/assessments`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) return
      const data = await res.json()
      if (Array.isArray(data.assessments)) {
        setHistory(
          data.assessments.map(item => ({
            ...item,
            time: item.time ? new Date(item.time).toLocaleString() : '',
          })),
        )
      }
    } catch {
      // Non-fatal if offline
    }
  }

  // Verify persisted session token against FastAPI on mount / page refresh
  useEffect(() => {
    const token = readStoredToken()
    if (!token) {
      return
    }

    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async res => {
        if (!res.ok) {
          throw new Error('Session invalid or expired')
        }
        return res.json()
      })
      .then(data => {
        setAuthToken(token)
        setUserSession(data.user)
        try {
          localStorage.setItem('credence_user_session', JSON.stringify(data.user))
        } catch {
          // Ignore storage errors
        }
        setScreen('workspace')
        loadAssessments(token)
      })
      .catch(() => {
        clearStoredAuth()
        setAuthToken('')
        setUserSession(null)
        setHistory([])
        setResult(null)
        setScreen('auth')
        setAuthMode('login')
      })
      .finally(() => {
        setVerifyingSession(false)
      })
  }, [])

  const activeEngine = useMemo(
    () => ENGINES.find(e => e.id === engineId) || ENGINES[0],
    [engineId],
  )

  function handleAuthenticated({ token, user }) {
    setAuthToken(token)
    setUserSession(user)
    setResult(null)
    try {
      localStorage.setItem('credence_auth_token', token)
      localStorage.setItem('credence_user_session', JSON.stringify(user))
    } catch {
      // Ignore storage errors
    }
    loadAssessments(token)
    setPage('dashboard')
    setScreen('workspace')
  }

  async function handleSignOut() {
    if (authToken) {
      fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      }).catch(() => {})
    }
    clearStoredAuth()
    setAuthToken('')
    setUserSession(null)
    setHistory([])
    setResult(null)
    setAuthMode('login')
    setScreen('auth')
  }

  async function handleDeleteAssessment(assessmentId, event) {
    event.stopPropagation()
    if (!authToken || !assessmentId) return
    try {
      const res = await fetch(`${API_BASE}/assessments/${assessmentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      })
      if (res.ok) {
        setHistory(prev => prev.filter(item => item.id !== assessmentId))
      }
    } catch {
      // Ignore transient errors
    }
  }

  function navigate(nextPage) {
    setPage(nextPage)
    setError('')
  }

  function updateEngineForm(setter) {
    return event => {
      const { name, value } = event.target
      setter(prev => ({ ...prev, [name]: value }))
    }
  }

  function resetCurrentForm() {
    setError('')
    if (engineId === 'indian-retail') setRetailForm(RETAIL_INITIAL)
    else if (engineId === 'indian-high-ticket') setHighTicketForm(HIGH_TICKET_INITIAL)
    else setLegacyForm(LEGACY_INITIAL)
  }

  const livePreview = useMemo(() => {
    if (engineId === 'indian-retail') {
      const amt = Number(retailForm.loan_amount_requested_inr)
      const rate = Number(retailForm.interest_rate_offered_pct)
      const months = Number(retailForm.loan_tenure_months)
      const income = Number(retailForm.monthly_income_inr)
      const existingEmi = Number(retailForm.existing_emi_monthly_inr || 0)
      if (!amt || !months) return null
      const emi = computeMonthlyEMI(amt, rate || 12, months)
      const foir = income > 0 && emi ? ((emi + existingEmi) / income) * 100 : null
      const lti = income > 0 ? amt / (income * 12) : null
      return { amt, emi, foir, lti }
    }
    if (engineId === 'indian-high-ticket') {
      const amt = Number(highTicketForm.loan_amount)
      const years = Number(highTicketForm.loan_term)
      const incomeAnnum = Number(highTicketForm.income_annum)
      const totalAssets =
        Number(highTicketForm.residential_assets_value || 0) +
        Number(highTicketForm.commercial_assets_value || 0) +
        Number(highTicketForm.luxury_assets_value || 0) +
        Number(highTicketForm.bank_asset_value || 0)
      if (!amt || !years) return null
      const emi = computeMonthlyEMI(amt, 9.5, years * 12)
      const foir = incomeAnnum > 0 && emi ? (emi / (incomeAnnum / 12)) * 100 : null
      const lti = incomeAnnum > 0 ? amt / incomeAnnum : null
      const assetCover = amt > 0 && totalAssets > 0 ? totalAssets / amt : null
      return { amt, emi, foir, lti, assetCover, totalAssets }
    }
    return null
  }, [engineId, retailForm, highTicketForm])

  async function runAssessment(event) {
    event.preventDefault()
    if (loading) return
    setLoading(true)
    setError('')

    const rawForm =
      engineId === 'indian-retail'
        ? retailForm
        : engineId === 'indian-high-ticket'
          ? highTicketForm
          : legacyForm

    try {
      const payload = Object.fromEntries(
        Object.entries(rawForm).map(([key, value]) => [
          key,
          value !== '' && !Number.isNaN(Number(value)) ? Number(value) : value,
        ]),
      )

      const headers = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }

      const response = await fetch(`${API_BASE}${activeEngine.endpoint}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      })

      const data = await response.json()
      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail.map(item => `${item.loc?.join('.')}: ${item.msg}`).join('; ')
          : data.detail
        throw new Error(detail || `Request failed: ${response.status}`)
      }

      setResult(data)
      const amountDisplay =
        engineId === 'indian-retail'
          ? formatIndianCompact(rawForm.loan_amount_requested_inr)
          : engineId === 'indian-high-ticket'
            ? formatIndianCompact(rawForm.loan_amount)
            : `${rawForm.credit_amount} DM`

      const productLabel =
        engineId === 'indian-retail'
          ? rawForm.loan_purpose
          : engineId === 'indian-high-ticket'
            ? 'High-Ticket Asset Loan'
            : 'Legacy German Credit'

      setHistory(prev => [
        {
          id: data.assessment_id || String(Date.now()),
          time: new Date().toLocaleString(),
          engine: activeEngine.title,
          product: productLabel,
          amount: amountDisplay,
          probability: data.bad_risk_probability,
          riskTier: data.risk_tier || (data.flagged_for_review ? 'Flagged' : 'Clear'),
          flagged: data.flagged_for_review,
          model: data.model_version,
          fullResult: data,
        },
        ...prev,
      ])
      setPage('results')
    } catch (err) {
      setError(
        `${err.message}. Ensure FastAPI is running at ${API_BASE} and CORS allows this origin.`,
      )
    } finally {
      setLoading(false)
    }
  }

  const serviceOnline = Boolean(health?.status === 'ok')

  if (verifyingSession) {
    return (
      <div className="session-loader">
        <div className="brand-symbol">C</div>
        <p>Verifying CrEdEnCe session…</p>
      </div>
    )
  }

  if (screen === 'landing') {
    return (
      <LandingView
        indianInfo={indianInfo}
        serviceOnline={serviceOnline}
        onGoAuth={mode => {
          if (authToken && userSession) {
            setScreen('workspace')
            return
          }
          setAuthMode(mode)
          setScreen('auth')
        }}
      />
    )
  }

  if (screen === 'auth' || !authToken || !userSession) {
    return (
      <AuthView
        key={authMode}
        initialMode={authMode}
        onBackLanding={() => setScreen('landing')}
        onAuthenticated={handleAuthenticated}
      />
    )
  }

  const displayName = userSession.full_name || userSession.name || 'Analyst'
  const initials = displayName
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <div className="sidebar-shell kw-root-shell">
      <WorkspaceBackdrop />
      <aside className="sidebar">
        <button className="brand" onClick={() => navigate('dashboard')}>
          <span className="brand-symbol">C</span>
          <span className="brand-wordmark">
            CrEdEnCe
            <small>CREDIT INTELLIGENCE</small>
          </span>
        </button>

        <div className="sidebar-badge-card">
          <div className="status-row">
            <span className={`pulse-dot ${serviceOnline && health?.mongodb_connected ? 'on' : 'off'}`} />
            <strong>{health?.mongodb_connected ? 'MONGODB LIVE' : 'API STANDBY'}</strong>
          </div>
          <small>
            {health?.mongodb_connected
              ? `DB: ${health.mongodb_database} · Retail + Crore + v1`
              : 'Start MongoDB & uvicorn backend.main:app'}
          </small>
        </div>

        {['WORKSPACE', 'INTELLIGENCE'].map(group => (
          <div className="nav-group" key={group}>
            <div className="nav-heading">{group}</div>
            {navigation
              .filter(item => item.group === group)
              .map(item => (
                <button
                  key={item.id}
                  className={`nav-link ${page === item.id ? 'selected' : ''}`}
                  onClick={() => navigate(item.id)}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                  {item.tag && <span className="nav-new">{item.tag}</span>}
                </button>
              ))}
          </div>
        ))}

        <div className="nav-group">
          <div className="nav-heading">PLATFORM</div>
          <button className="nav-link" onClick={() => setScreen('landing')}>
            <span className="nav-icon">ⓘ</span>
            <span>About CrEdEnCe</span>
          </button>
        </div>

        <div className="sidebar-spacer" />

        <div className="sidebar-promo">
          <strong>Dual INR Coverage</strong>
          <p>Indian retail (₹25K–₹15L+) &amp; asset-backed credit (₹3L–₹3.95Cr+) with SHAP XAI.</p>
          <button onClick={() => navigate('architecture')}>Open 3D AI Lab ↗</button>
        </div>

        <div className="profile-row">
          <div className="profile-avatar">{initials}</div>
          <div className="profile-meta">
            <strong>{displayName}</strong>
            <small>{userSession.role || 'Risk Workspace'}</small>
          </div>
          <button
            type="button"
            className="signout-btn"
            title="Sign out"
            onClick={handleSignOut}
          >
            ↪
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="breadcrumb">
            <span>CrEdEnCe</span>
            <b>/</b>
            {navigation.find(item => item.id === page)?.label || 'Overview'}
          </div>
          <div className="topbar-right">
            <div className="service-status">
              <i className={serviceOnline ? 'on' : 'off'} />
              <span>INR &amp; SHAP SERVICE</span>
              <strong>{serviceOnline ? 'ONLINE' : 'STANDBY'}</strong>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleSignOut}>
              Sign Out
            </button>
          </div>
        </header>

        <main className="page-content">
          {page === 'dashboard' && (
            <DashboardView
              userName={displayName}
              onLaunch={targetEngine => {
                if (targetEngine) setEngineId(targetEngine)
                navigate('assessment')
              }}
              onArchitecture={() => navigate('architecture')}
              onOpenResult={item => {
                setResult(item.fullResult)
                navigate('results')
              }}
              history={history}
              indianInfo={indianInfo}
              serviceOnline={serviceOnline}
            />
          )}

          {page === 'assessment' && (
            <section className="page-section assessment-page">
              <div className="page-heading">
                <span>CrEdEnCe · MULTI-ENGINE UNDERWRITING</span>
                <h1>New Credit Risk Assessment</h1>
                <p>
                  Choose the engine matching the Indian loan scale and product. All inputs start
                  empty—no fabricated default values.
                </p>
              </div>

              <div className="engine-selector-grid">
                {ENGINES.map(eng => (
                  <button
                    key={eng.id}
                    type="button"
                    className={`engine-card ${engineId === eng.id ? 'active' : ''}`}
                    onClick={() => {
                      setEngineId(eng.id)
                      setError('')
                    }}
                  >
                    <span className="engine-badge">{eng.badge}</span>
                    <strong>{eng.title}</strong>
                    <p>{eng.subtitle}</p>
                  </button>
                ))}
              </div>

              <div className="notice">
                <strong>Dataset &amp; Validation Notice</strong>
                <span>{activeEngine.notice}</span>
              </div>

              {error && <div className="error-banner">{error}</div>}

              {livePreview && (
                <div className="live-preview-bar">
                  <div>
                    <span>LOAN SCALE</span>
                    <strong className="inr-highlight">{formatIndianCompact(livePreview.amt)}</strong>
                  </div>
                  {livePreview.emi && (
                    <div>
                      <span>EST. EMI / MONTH</span>
                      <strong className="inr-highlight">{formatINR(livePreview.emi)}</strong>
                    </div>
                  )}
                  {livePreview.foir !== null && (
                    <div>
                      <span>EST. FOIR</span>
                      <strong>{livePreview.foir.toFixed(1)}%</strong>
                    </div>
                  )}
                  {livePreview.lti !== null && (
                    <div>
                      <span>LOAN-TO-INCOME</span>
                      <strong>{livePreview.lti.toFixed(2)}×</strong>
                    </div>
                  )}
                  {livePreview.assetCover !== undefined && livePreview.assetCover !== null && (
                    <div>
                      <span>ASSET COVERAGE</span>
                      <strong>{livePreview.assetCover.toFixed(2)}×</strong>
                    </div>
                  )}
                </div>
              )}

              <form className="surface-card assessment-form" onSubmit={runAssessment}>
                {engineId === 'indian-retail' && (
                  <StructuredFieldSections
                    sections={RETAIL_FIELDS}
                    form={retailForm}
                    onChange={updateEngineForm(setRetailForm)}
                  />
                )}

                {engineId === 'indian-high-ticket' && (
                  <StructuredFieldSections
                    sections={HIGH_TICKET_FIELDS}
                    form={highTicketForm}
                    onChange={updateEngineForm(setHighTicketForm)}
                  />
                )}

                {engineId === 'legacy-german' && (
                  <>
                    <div className="form-section-head">
                      <div>
                        <span>01 / NUMERICAL FEATURES (HISTORICAL DM)</span>
                        <h3>Applicant numerical profile</h3>
                      </div>
                      <small>7 fields</small>
                    </div>
                    <div className="field-grid">
                      {LEGACY_NUMERIC.map(([name, label, placeholder, min, max]) => (
                        <label className="field" key={name}>
                          <span>{label}</span>
                          <input
                            name={name}
                            type="number"
                            step={name === 'credit_amount' ? 'any' : '1'}
                            min={min}
                            max={max}
                            placeholder={placeholder}
                            value={legacyForm[name]}
                            onChange={updateEngineForm(setLegacyForm)}
                            required
                          />
                        </label>
                      ))}
                    </div>

                    <div className="form-section-head category-head">
                      <div>
                        <span>02 / CATEGORICAL FEATURES</span>
                        <h3>German Credit code categories</h3>
                      </div>
                      <small>13 fields</small>
                    </div>
                    <div className="field-grid">
                      {LEGACY_CATEGORIES.map(([name, label, options, placeholder]) => (
                        <label className="field" key={name}>
                          <span>{label}</span>
                          <select
                            name={name}
                            value={legacyForm[name]}
                            onChange={updateEngineForm(setLegacyForm)}
                            required
                          >
                            <option value="" disabled>
                              {placeholder}
                            </option>
                            {options.map(([code, description]) => (
                              <option key={code} value={code}>
                                {description}
                              </option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                  </>
                )}

                <div className="form-actions">
                  <button className="btn btn-secondary" type="button" onClick={resetCurrentForm}>
                    Reset fields
                  </button>
                  <button className="btn btn-primary" type="submit" disabled={loading}>
                    {loading ? 'Running ML + SHAP analysis…' : 'Run Risk Assessment & SHAP'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {page === 'results' && (
            <section className="page-section">
              <div className="page-heading">
                <span>CrEdEnCe · EXPLAINABLE INTELLIGENCE</span>
                <h1>Risk Prediction &amp; SHAP Insights</h1>
                <p>
                  Calibrated model probability, derived Indian banking ratios, repayment sensitivity
                  simulator, and exact SHAP feature attribution.
                </p>
              </div>
              {!result ? (
                <div className="surface-card empty-card">
                  <h3>No assessment executed yet</h3>
                  <p>
                    Run an Indian retail, crore asset-backed, or legacy assessment to inspect SHAP
                    risk drivers.
                  </p>
                  <button className="btn btn-primary" onClick={() => navigate('assessment')}>
                    Launch Assessment
                  </button>
                </div>
              ) : (
                <RiskResultsView
                  result={result}
                  onNewAssessment={() => navigate('assessment')}
                  onOpenShapStudio={() => navigate('shap')}
                />
              )}
            </section>
          )}

          {page === 'shap' && (
            <ShapExplainerView
              result={result}
              history={history}
              onSelectAssessment={item => setResult(item.fullResult)}
              onRunAssessment={() => navigate('assessment')}
            />
          )}

          {page === 'architecture' && (
            <ArchitectureLabView indianInfo={indianInfo} lastResult={result} />
          )}

          {page === 'history' && (
            <section className="page-section">
              <div className="page-heading">
                <span>CrEdEnCe · MONGODB ASSESSMENT LEDGER</span>
                <h1>Assessment Ledger</h1>
                <p>
                  Assessments persisted in MongoDB for your account. Click any record to inspect its
                  full SHAP breakdown.
                </p>
              </div>
              <div className="surface-card history-card">
                {history.length === 0 ? (
                  <div className="empty-card">
                    <h3>No saved assessments yet</h3>
                    <p>Completed risk assessments will be saved to MongoDB automatically.</p>
                    <button className="btn btn-primary" onClick={() => navigate('assessment')}>
                      Start First Assessment
                    </button>
                  </div>
                ) : (
                  history.map(item => (
                    <div
                      role="button"
                      tabIndex={0}
                      className="history-item history-clickable"
                      key={item.id}
                      onClick={() => {
                        setResult(item.fullResult)
                        navigate('results')
                      }}
                      onKeyDown={e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          setResult(item.fullResult)
                          navigate('results')
                        }
                      }}
                    >
                      <div>
                        <strong>
                          {item.product} · <span className="inr-highlight">{item.amount}</span>
                        </strong>
                        <small>
                          {item.time} · {item.engine} · {item.model}
                        </small>
                      </div>
                      <strong className="history-score">
                        {(Number(item.probability) * 100).toFixed(2)}%
                      </strong>
                      <span className={item.flagged ? 'status-review' : 'status-clear'}>
                        {item.riskTier}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm history-del-btn"
                        title="Delete saved assessment"
                        onClick={e => handleDeleteAssessment(item.id, e)}
                      >
                        Delete
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </main>

        <footer className="footer">
          <span>CrEdEnCe · AI-Powered Indian Credit Risk &amp; Explainability Ecosystem</span>
          <span>Academic Research &amp; Decision-Support Prototype · Human Review Required</span>
        </footer>
      </div>
    </div>
  )
}

function StructuredFieldSections({ sections, form, onChange }) {
  return sections.map((sec, idx) => (
    <div key={sec.section}>
      <div className={`form-section-head ${idx > 0 ? 'category-head' : ''}`}>
        <div>
          <span>{sec.section}</span>
          <h3>{sec.title}</h3>
        </div>
        <small>{sec.fields.length} fields</small>
      </div>
      <div className="field-grid">
        {sec.fields.map(field => {
          const val = form[field.name]
          const compact = field.currencyHint && val !== '' ? formatIndianCompact(val) : ''
          return (
            <label className="field" key={field.name}>
              <div className="field-label-row">
                <span>{field.label}</span>
                {compact && <em className="currency-pill">{compact}</em>}
              </div>
              {field.type === 'select' ? (
                <select name={field.name} value={val} onChange={onChange} required>
                  <option value="" disabled>
                    {field.placeholder}
                  </option>
                  {field.options.map(([optVal, optLabel]) => (
                    <option key={optVal} value={optVal}>
                      {optLabel}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  name={field.name}
                  type="number"
                  min={field.min}
                  max={field.max}
                  step={field.step}
                  placeholder={field.placeholder}
                  value={val}
                  onChange={onChange}
                  required
                />
              )}
            </label>
          )
        })}
      </div>
    </div>
  ))
}

function DashboardView({
  userName,
  onLaunch,
  onArchitecture,
  onOpenResult,
  history,
  indianInfo,
  serviceOnline,
}) {
  const retailAuc = indianInfo?.retail?.test_metrics?.roc_auc
  const highTicketAuc = indianInfo?.high_ticket?.test_metrics?.roc_auc

  return (
    <motion.section
      className="bento-home"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28 }}
    >
      <div className="bento-hero">
        <div className="bento-hero-left">
          <span className="hero-eyebrow">
            WORKSPACE · {userName ? userName.toUpperCase() : 'ANALYST'}
          </span>
          <h1>
            Indian Risk Scoring from <span className="inr-highlight">₹25,000</span> to{' '}
            <span className="inr-highlight">₹3.95+ Crores</span>.
          </h1>
          <p>
            Select an Indian lending engine below to evaluate borrower risk with CIBIL scores, FOIR
            and Loan-to-Income ratios, collateral coverage, and audited SHAP explainability.
          </p>
          <div className="hero-actions">
            <button className="btn btn-primary" onClick={() => onLaunch('indian-retail')}>
              Retail Loan Assessment (₹25K–₹15L+)
            </button>
            <button className="btn btn-accent" onClick={() => onLaunch('indian-high-ticket')}>
              Crore Asset Engine (₹3L–₹3.95Cr+)
            </button>
            <button className="btn btn-secondary" onClick={onArchitecture}>
              Open 3D AI Lab
            </button>
          </div>
        </div>

        <div className="bento-kpi-grid">
          <div className="telemetry-card">
            <span>RETAIL ENGINE (25K)</span>
            <strong>{retailAuc ? `${(retailAuc * 100).toFixed(2)}%` : '86.79%'}</strong>
            <small>Test ROC-AUC · {indianInfo?.retail?.selected_model || 'LogisticRegression'}</small>
          </div>
          <div className="telemetry-card">
            <span>CRORE ENGINE (4.27K)</span>
            <strong>{highTicketAuc ? `${(highTicketAuc * 100).toFixed(2)}%` : '100.00%'}</strong>
            <small>Test ROC-AUC · {indianInfo?.high_ticket?.selected_model || 'RandomForest'}</small>
          </div>
          <div className="telemetry-card">
            <span>SHAP AUDIT ERROR</span>
            <strong>0.000000</strong>
            <small>Exact additive feature reconciliation</small>
          </div>
          <div className="telemetry-card">
            <span>API &amp; LEGACY v1</span>
            <strong>{serviceOnline ? 'ONLINE' : 'STANDBY'}</strong>
            <small>FastAPI + German credit-risk-v1 preserved</small>
          </div>
        </div>
      </div>

      <div className="portal-service-grid">
        <article className="feature-card">
          <span className="card-tag">01 · RETAIL INR</span>
          <h3>Multi-Purpose Retail</h3>
          <p>
            Personal, Education, Vehicle, Home Renovation, Medical, Wedding &amp; MSME Expansion
            loans with CIBIL, utilization, and delinquency analysis.
          </p>
          <button className="portal-view-more" onClick={() => onLaunch('indian-retail')}>
            Launch Retail <span>↗</span>
          </button>
        </article>

        <article className="feature-card">
          <span className="card-tag">02 · CRORE ASSETS</span>
          <h3>High-Ticket &amp; Crores</h3>
          <p>
            Evaluates large-ticket INR credit up to ₹3.95 Crores against annual income, CIBIL
            score, and residential, commercial, luxury &amp; bank assets.
          </p>
          <button className="portal-view-more" onClick={() => onLaunch('indian-high-ticket')}>
            Launch Crore Engine <span>↗</span>
          </button>
        </article>

        <article className="feature-card">
          <span className="card-tag">03 · 3D TOPOLOGY</span>
          <h3>3D AI Pipeline Lab</h3>
          <p>
            Interactive HD 3D architecture showing inputs, preprocessing, model cores (LR / 300-tree
            RF), and live CV test benchmarks.
          </p>
          <button className="portal-view-more" onClick={onArchitecture}>
            Open 3D Lab <span>↗</span>
          </button>
        </article>

        <article className="feature-card">
          <span className="card-tag">04 · LEGACY BASELINE</span>
          <h3>German Credit v1</h3>
          <p>
            Preserved 1994 Statlog German Credit Logistic Regression endpoint in historical Deutsche
            Mark units for baseline comparison.
          </p>
          <button className="portal-view-more" onClick={() => onLaunch('legacy-german')}>
            Open Legacy v1 <span>↗</span>
          </button>
        </article>
      </div>

      <div className="portal-lower-grid">
        <section className="surface-card">
          <div className="card-heading">
            <div>
              <span>SESSION ACTIVITY</span>
              <h3>Recent Assessments</h3>
            </div>
            <span className="pill-badge">{history.length} RUNS</span>
          </div>
          {history.length === 0 ? (
            <p className="muted-copy">
              No assessments run in this browser session yet. Launch any engine above to generate
              risk probabilities and SHAP explanations.
            </p>
          ) : (
            <div className="mini-history">
              {history.slice(0, 4).map(item => (
                <button
                  type="button"
                  key={item.id}
                  className="mini-history-row"
                  onClick={() => onOpenResult(item)}
                >
                  <div>
                    <strong>{item.product}</strong>
                    <small>
                      {item.amount} · {item.model}
                    </small>
                  </div>
                  <b>{(Number(item.probability) * 100).toFixed(1)}%</b>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="surface-card">
          <div className="card-heading">
            <div>
              <span>GOVERNANCE &amp; PROVENANCE</span>
              <h3>Responsible AI Scope</h3>
            </div>
            <span className="pill-badge">PROTOTYPE</span>
          </div>
          <p className="muted-copy">
            CrEdEnCe Indian engines are trained on simulated/synthetic CIBIL-style datasets (25,000
            retail + 4,269 high-ticket rows) for academic research and decision-support
            demonstration. Predictions require human review and are not official bureau scores or
            automated loan approvals.
          </p>
        </section>
      </div>
    </motion.section>
  )
}

export default App
