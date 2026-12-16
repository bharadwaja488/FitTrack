import { useState, useEffect, useRef } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Footprints,
  ShieldCheck,
  HeartPulse,
  Target,
  Activity,
} from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { API_BASE, authApi } from './services/api'
import { useAuth } from './AuthContext'
import { Brand } from './UI'
import { beginSubmission, finishSubmission } from './submissionGuard'

function Runners() {
  return (
    <img
      className="runners"
      src="/trail.webp"
      alt="Two runners on a mountain trail at sunrise"
      width="1254"
      height="1254"
      fetchpriority="high"
    />
  )
}

export function Landing() {
  const { account } = useAuth()
  return (
    <div className="landing">
      <nav className="landing-nav">
        <Brand />
        <div className="landing-links">
          <a href="#features">Features</a>
          <a href="#about">About</a>
        </div>
        <div className="hero-actions">
          {account ? (
            <Link to="/app" className="button button-primary">
              Open FitTrack <ArrowRight size={16} />
            </Link>
          ) : (
            <>
              <Link to="/login">Log in</Link>
              <Link className="button button-primary" to="/signup">
                Get started <ArrowUpRight size={16} />
              </Link>
            </>
          )}
        </div>
      </nav>
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">
              <Activity size={18} />
              Personal fitness tracker
            </span>
            <h1>
              Your fitness,
              <br />
              <em>in focus.</em>
            </h1>
            <p>
              Log your workouts, track daily steps and see how your weight changes over time. Keep it all
              in one private space.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" to={account ? '/app' : '/signup'}>
                {account ? 'Open dashboard' : 'Create your account'}
                <ArrowRight size={18} />
              </Link>
              <a className="button button-ghost" href="#features">
                Explore features
              </a>
            </div>
          </div>
          <div className="hero-art">
            <Runners />
            <div className="sample" aria-label="Example of daily step progress">
              <span className="sample-ring">
                <Footprints size={22} />
              </span>
              <div>
                <small>Daily steps · Example</small>
                <b>
                  8,240 <span>/ 10,000</span>
                </b>
              </div>
            </div>
          </div>
        </section>
        <section id="features" className="feature-grid">
          {[
            [
              Footprints,
              'Track movement',
              'Record steps, cardio and strength sessions. Compare distance, duration and pace.',
            ],
            [
              HeartPulse,
              'Understand your metrics',
              'See how your profile and activity level shape your daily energy estimates.',
            ],
            [
              Target,
              'Follow your goals',
              'Set a weight goal and compare weekly and monthly changes from your weigh-ins.',
            ],
          ].map(([Icon, title, copy]) => (
            <article key={title}>
              <span className="stat-icon">
                <Icon size={22} />
              </span>
              <h2>{title}</h2>
              <p>{copy}</p>
            </article>
          ))}
        </section>
        <section id="about">
          <ShieldCheck size={32} />
          <div>
            <h2>Private by design</h2>
            <p>
              Your profile, goals and activity history are linked to your account. You decide what to
              log, update or delete.
            </p>
          </div>
          <Link className="button button-ghost" to={account ? '/app' : '/login'}>
            {account ? 'Dashboard' : 'Log in'}
            <ArrowRight size={16} />
          </Link>
        </section>
      </main>
      <footer>
        <Brand />
        <span>© 2026 FitTrack</span>
      </footer>
    </div>
  )
}
function AuthFrame({ title, subtitle, children }) {
  return (
    <div className="auth-page">
      <header className="auth-nav">
        <Brand />
        <Link to="/" className="auth-back">
          <ArrowLeft size={16} /> Back
        </Link>
      </header>
      <main className="auth-shell">
        <div className="auth-art">
          <Runners />
        </div>
        <section className="auth-card">
          <h1>{title}</h1>
          <p>{subtitle}</p>
          {children}
          <p className="auth-privacy">
            <ShieldCheck size={16} /> Your fitness records are private to you.
          </p>
        </section>
      </main>
    </div>
  )
}
function GoogleOption() {
  const [enabled, setEnabled] = useState(false)
  useEffect(() => {
    let active = true
    authApi
      .providers()
      .then((r) => {
        if (active) setEnabled(r.data.google_enabled)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  return enabled ? (
    <>
      <a href={API_BASE + '/auth/google'} className="button button-ghost google-button">
        <GoogleMark />
        Continue with Google
      </a>
      <div className="auth-divider">or use email</div>
    </>
  ) : null
}
function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" width="17" height="17" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z"
        transform="translate(0 5)"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.9c-.58 2.96-2.26 5.48-4.76 7.18l7.72 5.99c4.51-4.17 7.12-10.31 7.12-17.64Z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.94 23.94 0 0 0 0 24c0 3.88.93 7.55 2.56 10.78l7.97-6.19Z"
        transform="translate(0 0)"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.9-5.81l-7.72-5.99c-2.14 1.44-4.88 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"
      />
    </svg>
  )
}
function AuthFields({ mode, notify }) {
  const { authenticate } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm_password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submissionLock = useRef(false)
  const change = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }
  const submit = async (event) => {
    event.preventDefault()
    if (!beginSubmission(submissionLock)) return
    setError('')
    setBusy(true)
    try {
      if (mode === 'signup') {
        if (form.password !== form.confirm_password) {
          setError('The passwords don’t match. Please re-enter them.')
          return
        }
        const response = await authApi.register(form)
        notify(response.data.message)
        navigate('/login')
        return
      }
      const response = await authApi.login(form)
      authenticate(response.data)
      notify('Welcome back')
      navigate(!response.data.account.has_profile ? '/onboarding' : '/app')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }
  return (
    <form className="auth-form" onSubmit={submit}>
      {mode === 'signup' && (
        <label>
          Full name
          <input
            name="full_name"
            autoComplete="name"
            value={form.full_name}
            onChange={change}
            placeholder="Your name"
            maxLength="100"
            required
          />
        </label>
      )}
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={change}
          placeholder="you@example.com"
          required
        />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          value={form.password}
          onChange={change}
          placeholder={mode === 'signup' ? 'At least 12 characters' : 'Your password'}
          required
          minLength={mode === 'signup' ? 12 : 1}
        />
        {mode === 'signup' && (
          <small className="field-note">
            12+ characters with upper and lowercase letters and a number.
          </small>
        )}
      </label>
      {mode === 'signup' && (
        <label>
          Confirm password
          <input
            name="confirm_password"
            type="password"
            autoComplete="new-password"
            value={form.confirm_password}
            onChange={change}
            placeholder="Enter your password again"
            required
          />
        </label>
      )}
      {error && (
        <div className="form-error" role="alert" aria-live="assertive">
          {error}
        </div>
      )}
      <button className="button button-primary auth-submit" disabled={busy}>
        {busy ? (
          <>
            <span className="spinner dark" /> Please wait…
          </>
        ) : mode === 'signup' ? (
          'Create account'
        ) : (
          'Log in'
        )}
        <ArrowRight size={15} />
      </button>
      {mode === 'login' && (
        <Link to="/forgot-password" className="forgot-link">
          Forgot password?
        </Link>
      )}
    </form>
  )
}
export function Signup({ notify }) {
  const { account } = useAuth()
  if (account) return <Navigate to={account.has_profile ? '/app' : '/onboarding'} replace />
  return (
    <AuthFrame
      title="Create your account"
      subtitle="A private place to understand your fitness progress."
    >
      <GoogleOption />
      <AuthFields mode="signup" notify={notify} />
      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
      <p className="terms-note">
        By creating an account, you agree to use FitTrack responsibly. Health metrics are estimates, not
        medical advice.
      </p>
    </AuthFrame>
  )
}
export function Login({ notify }) {
  const { account } = useAuth()
  const [search] = useSearchParams()
  if (account) return <Navigate to={account.has_profile ? '/app' : '/onboarding'} replace />
  return (
    <AuthFrame title="Welcome back" subtitle="Log in to your personal fitness space.">
      {search.get('error') && (
        <div className="form-error" role="alert">
          {search.get('error') === 'logout'
            ? 'Could not confirm sign-out. Check your connection and try again.'
            : 'Google sign-in could not be completed. Try again or use email.'}
        </div>
      )}
      <GoogleOption />
      <AuthFields mode="login" notify={notify} />
      <p className="auth-switch">
        New to FitTrack? <Link to="/signup">Create an account</Link>
      </p>
    </AuthFrame>
  )
}
export function ForgotPassword() {
  const [email, setEmail] = useState(''),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const r = await authApi.forgot({ email })
      if (r.data.mail_configured) {
        setMessage('If this email is registered, check your inbox and spam folder for a link valid for 30 minutes.')
      } else {
        setError('Password reset email is unavailable on this server.')
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthFrame
      title="Reset your password"
      subtitle="We’ll send a private reset link if your account uses that email."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          Email address
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
          />
        </label>
        {message && (
          <div className="form-success" role="status">
            <Check size={15} />
            {message}
          </div>
        )}
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <button className="button button-primary auth-submit" disabled={busy}>
          {busy ? 'Sending…' : 'Send reset link'}
          <ArrowRight size={15} />
        </button>
      </form>
      <p className="auth-switch">
        <Link to="/login">Back to log in</Link>
      </p>
    </AuthFrame>
  )
}
export function ResetPassword({ notify }) {
  const { hash } = useLocation()
  const { setAccount } = useAuth()
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (password !== confirm) {
        setError('The passwords don’t match. Please re-enter them.')
        return
      }
      const token = new URLSearchParams(hash.slice(1)).get('token') || params.get('token')
      if (!token) {
        setError('Open the link in your reset email or request a new one.')
        return
      }
      await authApi.reset({ token, password, confirm_password: confirm })
      setAccount(null)
      notify('Password reset. Log in with your new password.')
      navigate('/login', { replace: true })
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthFrame
      title="Choose a new password"
      subtitle="Use a strong password you haven’t used elsewhere."
    >
      <form className="auth-form" onSubmit={submit}>
        <label>
          New password
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength="12"
            required
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            minLength="12"
            required
          />
        </label>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <button className="button button-primary auth-submit" disabled={busy}>
          {busy ? 'Updating…' : 'Reset password'}
          <ArrowRight size={15} />
        </button>
      </form>
    </AuthFrame>
  )
}
