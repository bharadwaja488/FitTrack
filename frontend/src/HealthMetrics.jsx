import { useCallback, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Gauge, HeartPulse, Flame, Sparkles } from 'lucide-react'
import { getProfile } from './services/api'
import { Empty, MetricCard, PageTitle } from './UI'
export default function HealthMetrics() {
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    setLoading(true)
    getProfile()
      .then((response) => {
        setProfile(response.data.profile)
        setError('')
      })
      .catch((requestError) => setError(requestError.message))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => {
    load()
  }, [load])

  const activityNote = profile ? `${profile.activity_level_label} (×${profile.activity_multiplier})` : ''
  const targetValue =
    profile?.daily_calorie_target == null
      ? 'Not set'
      : Math.round(profile.daily_calorie_target).toLocaleString()

  return (
    <div className="page-wrap">
      <PageTitle
        eyebrow="YOUR PERSONAL BASELINE"
        title="Health Metrics"
        copy="Understand the estimates calculated from your profile."
        action={
          <Link to="/app/profile" className="button button-ghost">
            Update profile <ArrowUpRight size={14} />
          </Link>
        }
      />
      {error && (
        <div className="form-error" role="alert">
          {error}{' '}
          <button className="text-link" onClick={load}>
            Try again
          </button>
        </div>
      )}
      {loading ? (
        <div className="loading-panel">
          <span className="spinner" /> Loading your metrics…
        </div>
      ) : !error && !profile ? (
        <Empty
          icon={Gauge}
          title="Profile metrics are unavailable"
          copy="Complete or update your profile to see health estimates."
        />
      ) : (
        profile && (
          <>
            <div className="stats-grid health-grid">
              <MetricCard
                icon={Gauge}
                label="BODY MASS INDEX"
                value={Number(profile.bmi).toFixed(2)}
                note={`${profile.bmi_category} · Screening measure`}
              />
              <MetricCard
                icon={HeartPulse}
                label="BASAL METABOLIC RATE"
                value={Math.round(profile.bmr).toLocaleString()}
                unit=" kcal/day"
                note="Estimated energy at rest"
                tone="violet"
              />
              <MetricCard
                icon={Sparkles}
                label="TDEE / MAINTENANCE"
                value={Math.round(profile.tdee).toLocaleString()}
                unit=" kcal/day"
                note={activityNote}
                tone="orange"
              />
              <MetricCard
                icon={Flame}
                label="GOAL CALORIE TARGET"
                value={targetValue}
                unit={profile.daily_calorie_target == null ? '' : ' kcal/day'}
                note={
                  profile.daily_calorie_target == null
                    ? 'Set a goal to see a target.'
                    : 'Suggested by your fitness goal'
                }
                tone="violet"
              />
            </div>
            <section className="panel metrics-explainer">
              <div className="panel-heading">
                <div>
                  <span className="muted-label">ABOUT THESE ESTIMATES</span>
                  <h2>How your numbers are calculated</h2>
                </div>
              </div>
              <div className="metric-formulas">
                <article>
                  <b>BMI · {profile.bmi_category}</b>
                  <code>weight ÷ height²</code>
                  <p>{profile.bmi_explanation}</p>
                </article>
                <article>
                  <b>BMR</b>
                  <code>Mifflin–St Jeor</code>
                  <p>{profile.bmr_explanation} Height is converted from meters to centimeters.</p>
                </article>
                <article>
                  <b>TDEE · maintenance</b>
                  <code>BMR × {profile.activity_multiplier}</code>
                  <p>
                    {profile.tdee_explanation} Your profile activity level is{' '}
                    {profile.activity_level_label.toLowerCase()}.
                  </p>
                </article>
              </div>
              <p className="form-hint">
                Goal calorie suggestions appear after you set a fitness goal. Exercise calories are
                tracked separately. These estimates do not diagnose health conditions.
              </p>
            </section>
          </>
        )
      )}
    </div>
  )
}
