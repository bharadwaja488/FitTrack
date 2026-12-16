import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, CircleUserRound, HeartPulse } from 'lucide-react'
import { useAuth } from './AuthContext'
import { PageTitle, Brand } from './UI'
import { getProfile, saveProfile } from './services/api'
import { beginSubmission, finishSubmission } from './submissionGuard'
const blankProfile = {
  full_name: '',
  age: '',
  gender: 'female',
  height: '',
  weight: '',
  activity_level: 'moderate',
}
export default function ProfileEditor({ onboarding = false, notify }) {
  const { account, setAccount } = useAuth()
  const initialName = useRef(account?.full_name || '')
  const navigate = useNavigate()
  const [form, setForm] = useState({ ...blankProfile, full_name: account?.full_name || '' })
  const [loading, setLoading] = useState(!onboarding)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submissionLock = useRef(false)

  useEffect(() => {
    if (!onboarding) {
      getProfile()
        .then((response) => {
          const profile = response.data.profile
          if (profile) {
            setForm({
              ...blankProfile,
              ...profile,
              full_name: profile.name ?? initialName.current,
              age: String(profile.age ?? ''),
              height: String(profile.height ?? ''),
              weight: String(profile.weight ?? ''),
            })
          }
        })
        .catch((requestError) => setError(requestError.message))
        .finally(() => setLoading(false))
    }
  }, [account?.account_id, onboarding])

  const change = (event) => {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
    if (name === 'age' || name === 'weight') setError('')
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!beginSubmission(submissionLock)) return
    setError('')

    const ageText = form.age.trim()
    if (!/^\d+$/.test(ageText) || Number(ageText) < 1 || Number(ageText) > 120) {
      setError('Age must be a whole number between 1 and 120.')
      finishSubmission(submissionLock)
      return
    }
    const weightText = form.weight.trim()
    const weightValue = Number(weightText)
    if (!weightText || !Number.isFinite(weightValue) || weightValue < 1 || weightValue > 500) {
      setError('Weight must be a number from 1 to 500 kg.')
      finishSubmission(submissionLock)
      return
    }
    if (!event.currentTarget.checkValidity()) {
      event.currentTarget.reportValidity()
      finishSubmission(submissionLock)
      return
    }

    setBusy(true)
    try {
      const { data } = await saveProfile({
        ...form,
        age: Number(ageText),
        height: Number(form.height),
        weight: weightValue,
      })
      setAccount((current) =>
        current && current.account_id === account.account_id
          ? { ...current, profile: data.profile, full_name: data.profile.name, has_profile: true }
          : current,
      )
      notify(onboarding ? 'Your personal profile is ready.' : 'Profile updated')
      navigate('/app')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  return (
    <div className="page-wrap profile-page">
      {onboarding && <Brand />}
      {onboarding ? (
        <PageTitle
          eyebrow="LET’S SET YOUR BASELINE"
          title="Make FitTrack yours."
          copy="Add your health details to calculate your personal estimates."
        />
      ) : (
        <PageTitle
          eyebrow="YOUR INFORMATION"
          title="My Profile"
          copy="Keep your health information current for relevant estimates."
        />
      )}
      {loading ? (
        <div className="loading-panel">
          <span className="spinner" /> Loading your profile…
        </div>
      ) : (
        <section className="panel editor-panel">
          <form className="form-stack personal-form" onSubmit={submit}>
            <div className="form-section-title">
              <span className="stat-icon">
                <CircleUserRound size={17} />
              </span>
              <div>
                <b>Personal details</b>
                <small>Only you can see this information.</small>
              </div>
            </div>
            <label>
              Full name
              <input
                name="full_name"
                value={form.full_name}
                onChange={change}
                maxLength="100"
                autoComplete="name"
                required
              />
            </label>
            <div className="form-row">
              <label>
                Age
                <input
                  name="age"
                  type="number"
                  min="1"
                  max="120"
                  step="1"
                  value={form.age}
                  onChange={change}
                  required
                />
              </label>
              <label>
                Gender
                <select name="gender" value={form.gender} onChange={change}>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </label>
            </div>
            <div className="form-row">
              <label>
                Height <i>meters</i>
                <input
                  name="height"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max="3"
                  value={form.height}
                  onChange={change}
                  placeholder="1.70"
                  required
                />
              </label>
              <label>
                Weight <i>kg</i>
                <input
                  name="weight"
                  type="text"
                  inputMode="decimal"
                  value={form.weight}
                  onChange={change}
                  placeholder="65"
                  required
                />
              </label>
            </div>
            <label>
              Typical activity level
              <select name="activity_level" value={form.activity_level} onChange={change}>
                <option value="sedentary">Mostly sitting</option>
                <option value="light">Lightly active</option>
                <option value="moderate">Moderately active</option>
                <option value="active">Very active</option>
                <option value="very_active">Extremely active</option>
              </select>
              <small className="field-note">
                We use this level to estimate your daily energy needs.
              </small>
            </label>
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <div className="calc-disclaimer">
              <HeartPulse size={15} />
              BMI and calorie values are estimates for general tracking. They do not diagnose health
              conditions.
            </div>
            <button className="button button-primary form-submit" disabled={busy}>
              {busy ? 'Saving…' : onboarding ? 'Complete my profile' : 'Save profile'}
              <ArrowRight size={15} />
            </button>
          </form>
        </section>
      )}
    </div>
  )
}
