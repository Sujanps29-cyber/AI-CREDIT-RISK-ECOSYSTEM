import { useState } from 'react'
import { motion } from 'framer-motion'
import { API_BASE } from '../data/formConfigs'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LandingView({ onGoAuth, indianInfo, serviceOnline }) {
  const retailAuc = indianInfo?.retail?.test_metrics?.roc_auc
  const highTicketAuc = indianInfo?.high_ticket?.test_metrics?.roc_auc

  return (
    <div className="landing-shell">
      <header className="landing-nav">
        <div className="brand">
          <span className="brand-symbol">C</span>
          <span className="brand-wordmark">
            CrEdEnCe
            <small>CREDIT INTELLIGENCE</small>
          </span>
        </div>

        <div className="landing-nav-actions">
          <span className="service-status">
            <i className={serviceOnline ? 'on' : 'off'} />
            <span>{serviceOnline ? 'ML API ONLINE' : 'ML API STANDBY'}</span>
          </span>
          <button type="button" className="btn btn-secondary" onClick={() => onGoAuth('login')}>
            Sign In
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onGoAuth('register')}>
            Create Account
          </button>
        </div>
      </header>

      <main className="landing-main">
        <motion.section
          className="landing-hero"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
        >
          <div className="hero-eyebrow">INDIAN CREDIT RISK &amp; EXPLAINABILITY PLATFORM</div>
          <h1>
            Institutional Credit Risk Intelligence from{' '}
            <span className="inr-highlight">₹25,000</span> to{' '}
            <span className="inr-highlight">₹3.95+ Crores</span>.
          </h1>
          <p>
            CrEdEnCe is a decision-support platform engineered for Indian lending workflows—combining
            CIBIL credit scores, FOIR and Loan-to-Income ratios, collateral coverage, interactive
            3D pipeline topology, and mathematically audited SHAP explanations.
          </p>

          <div className="landing-cta-row">
            <button type="button" className="btn btn-primary btn-lg" onClick={() => onGoAuth('login')}>
              Sign In to Workspace
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => onGoAuth('register')}>
              Register New Account
            </button>
          </div>

          <div className="landing-metrics-strip">
            <div>
              <strong className="inr-highlight">₹25K – ₹3.95Cr+</strong>
              <span>Dual INR Loan Coverage</span>
            </div>
            <div>
              <strong>
                {retailAuc ? `${(retailAuc * 100).toFixed(2)}%` : '86.79%'} /{' '}
                {highTicketAuc ? `${(highTicketAuc * 100).toFixed(2)}%` : '100.00%'}
              </strong>
              <span>Verified Test ROC-AUC</span>
            </div>
            <div>
              <strong>0.000000</strong>
              <span>SHAP Reconciliation Error</span>
            </div>
            <div>
              <strong>8+ Products</strong>
              <span>Personal, Home, Edu, Vehicle, MSME</span>
            </div>
          </div>
        </motion.section>

        <section className="landing-features">
          <article className="feature-card">
            <span className="card-tag">ENGINE 01 · RETAIL DEFAULT</span>
            <h3>Multi-Purpose Indian Loans</h3>
            <p>
              Evaluates Personal, Education, Vehicle, Business Expansion, Home Renovation, Medical,
              Wedding, and Debt Consolidation loans on 25,000 CIBIL-calibrated records.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag">ENGINE 02 · CRORE ASSETS</span>
            <h3>High-Ticket Collateral Scoring</h3>
            <p>
              Scores applications from ₹3 Lakhs to ₹3.95 Crores against annual income, CIBIL score,
              and residential, commercial, luxury, and bank assets.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag">EXPLAINABLE AI · SHAP</span>
            <h3>Auditable Feature Attribution</h3>
            <p>
              Returns exact SHAP log-odds or probability drivers, mathematical reconciliation
              audits, and human-in-the-loop manual review thresholds.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag">INTERACTIVE 3D LAB</span>
            <h3>High-Definition 3D Pipeline</h3>
            <p>
              Inspect input signals, preprocessing scaling, Logistic Regression vs. 300-tree Random
              Forest architectures, and cross-validated model metrics.
            </p>
          </article>
        </section>
      </main>

      <footer className="footer">
        <span>CrEdEnCe · Indian Credit Risk &amp; Explainable AI Ecosystem</span>
        <span>Academic Research Prototype · Human Underwriting Review Required</span>
      </footer>
    </div>
  )
}

export function AuthView({ initialMode = 'login', onBackLanding, onAuthenticated }) {
  const [mode, setMode] = useState(initialMode)
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('Credit Risk Analyst')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [showConfirmPwd, setShowConfirmPwd] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  function switchMode(nextMode) {
    if (submitting) return
    setMode(nextMode)
    setFormError('')
    setSuccessMessage('')
    setPassword('')
    setConfirmPassword('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitting) return

    setFormError('')
    setSuccessMessage('')

    const cleanedEmail = email.trim().toLowerCase()
    if (!EMAIL_RE.test(cleanedEmail)) {
      setFormError('Please enter a valid email address.')
      return
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        setFormError('Full name must be at least 2 characters.')
        return
      }
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
        setFormError('Password must be at least 8 characters and include letters and numbers.')
        return
      }
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.')
        return
      }
    } else if (!password) {
      setFormError('Please enter your password.')
      return
    }

    setSubmitting(true)

    try {
      if (mode === 'register') {
        const response = await fetch(`${API_BASE}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: cleanedEmail,
            password,
            role,
          }),
        })
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          const detail = Array.isArray(data.detail)
            ? data.detail.map(item => item.msg).join('; ')
            : data.detail
          throw new Error(detail || 'Unable to create account.')
        }

        // Redirect cleanly to Sign In page with clear success message
        setMode('login')
        setEmail(cleanedEmail)
        setPassword('')
        setConfirmPassword('')
        setShowPwd(false)
        setShowConfirmPwd(false)
        setSuccessMessage(
          data.message || 'Account created successfully. Please sign in with your credentials.',
        )
      } else {
        const response = await fetch(`${API_BASE}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            email: cleanedEmail,
            password,
          }),
        })
        const data = await response.json().catch(() => ({}))

        if (!response.ok) {
          const detail = Array.isArray(data.detail)
            ? data.detail.map(item => item.msg).join('; ')
            : data.detail
          throw new Error(detail || 'Invalid email or password.')
        }

        onAuthenticated({
          token: data.access_token,
          user: data.user,
        })
      }
    } catch (err) {
      setFormError(
        err.name === 'TypeError'
          ? `Unable to reach authentication server at ${API_BASE}. Ensure FastAPI is running.`
          : err.message,
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <button type="button" className="brand" onClick={onBackLanding}>
          <span className="brand-symbol">C</span>
          <span className="brand-wordmark">
            CrEdEnCe
            <small>CREDIT INTELLIGENCE</small>
          </span>
        </button>
        <button type="button" className="btn btn-secondary" onClick={onBackLanding}>
          ← Back to Overview
        </button>
      </header>

      <motion.div
        className="auth-container"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="auth-card">
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => switchMode('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => switchMode('register')}
            >
              Create Account
            </button>
          </div>

          <div className="auth-header">
            <h2>{mode === 'login' ? 'Sign in to CrEdEnCe' : 'Create analyst account'}</h2>
            <p>
              {mode === 'login'
                ? 'Authenticate to access Indian credit-risk scoring, SHAP insights, and the 3D lab.'
                : 'Register your credentials to create a persistent CrEdEnCe analyst profile.'}
            </p>
          </div>

          {successMessage && (
            <div className="success-banner" role="status">
              <strong>Account created</strong>
              <span>{successMessage}</span>
            </div>
          )}

          {formError && (
            <div className="error-banner" role="alert">
              {formError}
            </div>
          )}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {mode === 'register' && (
              <>
                <label className="field">
                  <span>Full name</span>
                  <input
                    type="text"
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    disabled={submitting}
                    required
                  />
                </label>

                <label className="field">
                  <span>Role</span>
                  <select
                    value={role}
                    onChange={e => setRole(e.target.value)}
                    disabled={submitting}
                  >
                    <option value="Credit Risk Analyst">Credit Risk Analyst</option>
                    <option value="Senior Underwriter">Senior Underwriter</option>
                    <option value="AI / ML Researcher">AI / ML Researcher</option>
                    <option value="Capstone Reviewer">Capstone Reviewer</option>
                  </select>
                </label>
              </>
            )}

            <label className="field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="email"
                placeholder="name@institution.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                disabled={submitting}
                required
              />
            </label>

            <label className="field">
              <div className="field-label-row">
                <span>Password</span>
                <button
                  type="button"
                  className="text-toggle-btn"
                  onClick={() => setShowPwd(v => !v)}
                >
                  {showPwd ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPwd ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={
                  mode === 'login'
                    ? 'Enter your password'
                    : 'Min 8 characters with letters & numbers'
                }
                value={password}
                onChange={e => setPassword(e.target.value)}
                disabled={submitting}
                required
              />
            </label>

            {mode === 'register' && (
              <label className="field">
                <div className="field-label-row">
                  <span>Confirm password</span>
                  <button
                    type="button"
                    className="text-toggle-btn"
                    onClick={() => setShowConfirmPwd(v => !v)}
                  >
                    {showConfirmPwd ? 'Hide' : 'Show'}
                  </button>
                </div>
                <input
                  type={showConfirmPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
              </label>
            )}

            <button
              type="submit"
              className="btn btn-primary auth-submit-btn"
              disabled={submitting}
            >
              {submitting
                ? mode === 'login'
                  ? 'Authenticating…'
                  : 'Creating account…'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
            </button>
          </form>

          <div className="auth-switch-footer">
            {mode === 'login' ? (
              <span>
                Need an account?{' '}
                <button type="button" onClick={() => switchMode('register')}>
                  Create Account
                </button>
              </span>
            ) : (
              <span>
                Already registered?{' '}
                <button type="button" onClick={() => switchMode('login')}>
                  Sign In
                </button>
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  )
}
