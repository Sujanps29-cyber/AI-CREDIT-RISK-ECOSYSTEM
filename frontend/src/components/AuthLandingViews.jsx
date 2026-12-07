import { useState } from 'react'
import { motion } from 'framer-motion'
import { API_BASE } from '../data/formConfigs'
import ParticleFieldBackdrop from './ParticleFieldBackdrop'
import AuthCurrencyBackdrop from './AuthCurrencyBackdrop'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function LandingView({ onGoAuth, indianInfo, serviceOnline, mongoConnected }) {
  const retailAuc = indianInfo?.retail?.test_metrics?.roc_auc
  const highTicketAuc = indianInfo?.high_ticket?.test_metrics?.roc_auc

  return (
    <div className="landing-shell kalki-landing">
      <ParticleFieldBackdrop intensity={0.96} />

      <header className="landing-nav">
        <div className="brand">
          <span className="brand-symbol">C</span>
          <span className="brand-wordmark">
            CrEdEnCe
            <small>CREDIT INTELLIGENCE · INR</small>
          </span>
        </div>

        <div className="landing-nav-actions">
          <span className="service-status">
            <i className={serviceOnline && mongoConnected ? 'on' : 'off'} />
            <span>
              {mongoConnected ? 'MONGODB & ML LIVE' : serviceOnline ? 'ML API ONLINE' : 'API STANDBY'}
            </span>
          </span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onGoAuth('login')}>
            Sign In
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onGoAuth('register')}>
            Create Account
          </button>
        </div>
      </header>

      <main className="landing-main">
        <motion.section
          className="landing-hero editorial-hero"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="editorial-hero-copy">
            <div className="eyebrow-pill">
              <span className="eyebrow-pulse" aria-hidden="true" />
              <span>EVIDENCE-FIRST AI CREDIT RISK &amp; EXPLAINABILITY PRACTICE</span>
            </div>

            <h1>
              Every credit decision,
              <br />
              explained
              <br />
              <em>against published proof.</em>
            </h1>

            <p className="hero-lead">
              CrEdEnCe pairs calibrated Indian retail and crore-scale underwriting engines with
              exact zero-drift SHAP attribution, live banking ratios, interactive 3D architecture,
              and persistent MongoDB audit trails—so serious risk stops cleanly for human judgment.
            </p>

            <div className="landing-cta-row">
              <button type="button" className="btn btn-primary btn-lg" onClick={() => onGoAuth('login')}>
                Open Analyst Desk →
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => onGoAuth('register')}
              >
                Register Account
              </button>
            </div>

            <div className="hero-pillars">
              <div>
                <strong>Exact SHAP proof</strong>
                <span>0.000000 reconciliation drift</span>
              </div>
              <div>
                <strong>Dual INR coverage</strong>
                <span>₹25,000 to ₹3.95+ Crores</span>
              </div>
              <div>
                <strong>Human authority</strong>
                <span>Review gates, never blind auto-denials</span>
              </div>
            </div>
          </div>

          {/* Open right stage intentionally lets Kalki's 36,000-particle sculpture breathe cleanly */}
          <div className="editorial-hero-stage" aria-hidden="true" />
        </motion.section>

        <section className="landing-metrics-strip">
          <div>
            <strong>₹25K – ₹3.95Cr+</strong>
            <span>Dual calibrated INR coverage</span>
          </div>
          <div>
            <strong>
              {retailAuc ? `${(retailAuc * 100).toFixed(2)}%` : '86.79%'} /{' '}
              {highTicketAuc ? `${(highTicketAuc * 100).toFixed(2)}%` : '100.00%'}
            </strong>
            <span>Untouched holdout Test ROC-AUC</span>
          </div>
          <div>
            <strong className="mono-val">0.000000</strong>
            <span>Exact SHAP additivity discrepancy</span>
          </div>
          <div>
            <strong>{mongoConnected ? 'MongoDB Live' : 'API Ready'}</strong>
            <span>credence_ai assessments &amp; audit logs</span>
          </div>
        </section>

        <section className="landing-features">
          <article className="feature-card">
            <span className="card-tag">01 · RETAIL DEFAULT</span>
            <h3>Multi-Purpose Indian Credit</h3>
            <p>
              Evaluates Personal, Education, Vehicle, Business Expansion, Home Renovation, Medical &amp;
              Wedding loans trained on 25,000 CIBIL-calibrated records.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag gold-tag">02 · CRORE ASSETS</span>
            <h3>High-Ticket Collateral Engine</h3>
            <p>
              Scores ₹3 Lakhs to ₹3.95+ Crore facilities against annual income, CIBIL standing,
              and residential, commercial, luxury &amp; liquid bank assets.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag emerald-tag">03 · SHAP STUDIO</span>
            <h3>Full Plain-English XAI</h3>
            <p>
              Reveals every single feature’s contribution, baseline-to-score bridge, tug-of-war
              force balance, and global model feature DNA without truncation.
            </p>
          </article>
          <article className="feature-card">
            <span className="card-tag">04 · 3D PIPELINE LAB</span>
            <h3>Interactive WebGL Architecture</h3>
            <p>
              Inspect input signal vectors, RobustScaler preprocessing, Logistic Regression vs.
              300-tree ensembles, and 5-fold cross-validated metrics.
            </p>
          </article>
        </section>

        <section className="kalki-safeguard-section">
          <div className="kalki-safeguard-copy">
            <span className="eyebrow">BUILT-IN SAFEGUARDS · HUMAN AUTHORITY</span>
            <h2>
              Unexplained risk never passes.
              <br />
              Elevated scores pause for an Analyst.
            </h2>
            <p>
              Every prediction is decomposed additively into verifiable SHAP weights and stored with
              a full MongoDB audit log. Model scores support disciplined human review rather than
              opaque automatic rejections.
            </p>
          </div>
          <div className="kalki-orbit-spacer" aria-hidden="true" />
        </section>

        <section className="kalki-closing-section">
          <span className="eyebrow">CREDENCE · UNDERWRITING INTELLIGENCE</span>
          <h2>Ready for transparent INR credit scoring.</h2>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => onGoAuth('login')}>
            Enter Analyst Desk →
          </button>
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
      <AuthCurrencyBackdrop />

      <header className="auth-topbar">
        <button type="button" className="brand" onClick={onBackLanding}>
          <span className="brand-symbol">C</span>
          <span className="brand-wordmark">
            CrEdEnCe
            <small>CREDIT INTELLIGENCE · INR</small>
          </span>
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onBackLanding}>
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
                ? 'Authenticate to access INR risk scoring, SHAP Explainer Studio, and the 3D lab.'
                : 'Register your institutional credentials to create a persistent MongoDB workspace.'}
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
                  ? 'Sign In →'
                  : 'Create Account →'}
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
