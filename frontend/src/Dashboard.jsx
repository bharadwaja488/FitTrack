import { useMemo, useState, useEffect, useRef, useCallback } from 'react'
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Bike,
  Dumbbell,
  Footprints,
  Flame,
  Gauge,
  HeartPulse,
  Plus,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { getSummary, getActivity, getGoal, getFitness, getRecentWorkouts } from './services/api'
import {
  finiteDisplay,
  isIsoDate,
  isRecord,
  isRecordArray,
  loadDashboardSection,
  activitySeries,
} from './dashboardSections'
import { PageTitle, MetricCard, Empty } from './UI'
import TrendChart from './TrendChart'
function StepRing({ steps, goal, percentage }) {
  const radius = 43
  const circumference = 2 * Math.PI * radius
  const progress =
    goal == null || percentage == null ? 0 : Math.min(100, Math.max(0, Number(percentage)))
  return (
    <div
      className="step-ring-wrap"
      role={goal == null ? undefined : 'progressbar'}
      aria-label={goal == null ? "Today's recorded steps" : "Today's step goal"}
      aria-valuenow={goal == null ? undefined : progress}
      aria-valuemin={goal == null ? undefined : 0}
      aria-valuemax={goal == null ? undefined : 100}
    >
      <svg className="step-ring" viewBox="0 0 112 112" aria-hidden="true">
        <circle className="step-ring-track" cx="56" cy="56" r={radius} />
        <circle
          className="step-ring-progress"
          cx="56"
          cy="56"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress / 100)}
        />
      </svg>
      <div className="step-ring-value">
        <b>{steps == null ? '—' : steps.toLocaleString()}</b>
        <span>steps</span>
      </div>
    </div>
  )
}
function DashboardSectionMessage({ loading, error, onRetry, children }) {
  if (!loading && !error) return null
  return (
    <div
      className={`dashboard-section-message ${error ? 'has-error' : ''}`}
      role={error ? 'alert' : 'status'}
    >
      {loading ? (
        <>
          <span className="spinner" />
          {children || 'Loading this section…'}
        </>
      ) : (
        <>
          <span>{error}</span>
          <button className="text-link" onClick={onRetry}>
            Retry this section
          </button>
        </>
      )}
    </div>
  )
}

export default function Dashboard() {
  const [summaryState, setSummaryState] = useState({ data: null, loading: true, error: '' })
  const [activityState, setActivityState] = useState({ data: null, loading: true, error: '' })
  const [fitnessState, setFitnessState] = useState({ data: null, loading: true, error: '' })
  const [workoutsState, setWorkoutsState] = useState({ data: null, loading: true, error: '' })
  const [goalState, setGoalState] = useState({ data: null, loading: true, error: '' })
  const [period, setPeriod] = useState('week')
  const [metric, setMetric] = useState('steps')
  const requestIds = useRef({ summary: 0, activity: 0, fitness: 0, workouts: 0, goal: 0 })
  const { account } = useAuth()

  const requestSection = useCallback(async (key, request, validate, unavailableMessage, setState) => {
    const requestId = ++requestIds.current[key]
    setState((current) => ({ ...current, loading: true, error: '' }))
    const result = await loadDashboardSection(request, validate, unavailableMessage)
    if (requestIds.current[key] === requestId) setState(result)
  }, [])

  const loadSummary = useCallback(
    () =>
      requestSection(
        'summary',
        getSummary,
        isRecord,
        'Health and activity summary is unavailable.',
        setSummaryState,
      ),
    [requestSection],
  )
  const loadActivity = useCallback(
    () =>
      requestSection(
        'activity',
        () => getActivity(period),
        isRecordArray,
        'Activity trend response was unavailable.',
        setActivityState,
      ),
    [period, requestSection],
  )
  const loadFitness = useCallback(
    () =>
      requestSection(
        'fitness',
        async () => {
          const response = await getFitness({ page: 1, per_page: 4 })
          return { data: response.data?.records }
        },
        isRecordArray,
        'Recent activity response was unavailable.',
        setFitnessState,
      ),
    [requestSection],
  )
  const loadWorkouts = useCallback(
    () =>
      requestSection(
        'workouts',
        getRecentWorkouts,
        isRecordArray,
        'Recent workouts response was unavailable.',
        setWorkoutsState,
      ),
    [requestSection],
  )
  const loadGoal = useCallback(
    () =>
      requestSection(
        'goal',
        getGoal,
        isRecord,
        'Weight progress response was unavailable.',
        setGoalState,
      ),
    [requestSection],
  )

  useEffect(() => {
    loadSummary()
    loadFitness()
    loadWorkouts()
    loadGoal()
  }, [loadSummary, loadFitness, loadWorkouts, loadGoal])
  useEffect(() => {
    loadActivity()
  }, [loadActivity])

  const summary = summaryState.data
  const goalData = goalState.data
  const recent = fitnessState.data || []
  const chart = useMemo(() => activitySeries(activityState.data, period), [activityState.data, period])
  const measures = {
    steps: 'Steps',
    distance: 'Distance',
    workout_minutes: 'Workout time',
    calories_burned: 'Calories burned',
  }
  const metricLabel = measures[metric]
  const goal = goalData?.goal
  const progress = goalData?.progress
  const todaySteps =
    summary?.steps_today == null || !Number.isFinite(Number(summary.steps_today))
      ? null
      : Number(summary.steps_today)
  const stepGoal = summary?.daily_step_goal
  const stepPercent =
    summary?.step_goal_percentage == null || !Number.isFinite(Number(summary.step_goal_percentage))
      ? null
      : Number(summary.step_goal_percentage)
  const currentWeight = goalData?.current_weight_kg
  const weightHistoryCount = Number.isFinite(Number(progress?.history_count))
    ? Number(progress.history_count)
    : 0
  const weeklyWeightChange = progress?.weekly_weight_change_kg
  const recentWorkouts = workoutsState.data || []
  const firstName = account?.full_name?.trim().split(/\s+/)[0] || 'there'
  const activityNote = summary?.activity_level_label
    ? `${summary.activity_level_label} · ×${finiteDisplay(summary?.activity_multiplier, 2)}`
    : 'Activity level not available'

  return (
    <div className="page-wrap dashboard-page">
      <PageTitle
        eyebrow="YOUR HEALTH AT A GLANCE"
        title={`Hi, ${firstName}`}
        copy="Here’s your fitness overview for today."
        action={
          <Link to="/app/activity" className="button button-primary">
            <Plus size={16} /> Log activity
          </Link>
        }
      />
      {summaryState.error && (
        <DashboardSectionMessage error={summaryState.error} onRetry={loadSummary} />
      )}

      <section className="dashboard-section health-section">
        <div className="stats-grid health-metric-grid">
          <MetricCard
            icon={Gauge}
            label="BODY MASS INDEX"
            value={summaryState.loading ? '—' : finiteDisplay(summary?.bmi, 1)}
            note={
              summaryState.loading
                ? 'Loading…'
                : summary?.bmi_category || (summaryState.error ? 'Unavailable' : 'Screening measure')
            }
          />
          <MetricCard
            icon={HeartPulse}
            label="BASAL METABOLIC RATE"
            value={summaryState.loading ? '—' : finiteDisplay(summary?.bmr)}
            unit=" kcal/day"
            note={summaryState.loading ? 'Loading…' : 'Estimated energy at rest'}
            tone="violet"
          />
          <MetricCard
            icon={Sparkles}
            label="DAILY MAINTENANCE"
            value={summaryState.loading ? '—' : finiteDisplay(summary?.tdee)}
            unit=" kcal/day"
            note={summaryState.loading ? 'Loading…' : activityNote}
            tone="blue"
          />
          {summary?.daily_calorie_target != null && (
            <MetricCard
              icon={Flame}
              label="GOAL CALORIE TARGET"
              value={finiteDisplay(summary.daily_calorie_target)}
              unit=" kcal/day"
              note="Based on your goal"
              tone="orange"
            />
          )}
        </div>
        <Link to="/app/health" className="text-link metrics-link">
          How these estimates work <ArrowUpRight size={14} />
        </Link>
      </section>

      <section className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <span className="muted-label">MOVEMENT</span>
              <h2>Activity over time</h2>
            </div>
            <span className="dashboard-period-note">
              {period === 'week' ? 'Last 7 days' : 'Last 30 days'}
            </span>
          </div>
          <div className="chart-controls">
            <div className="chart-tabs">
              {Object.entries(measures).map(([key, label]) => (
                <button
                  key={key}
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                  className={metric === key ? 'selected' : ''}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="chart-tabs">
              {[
                ['week', '7 days'],
                ['month', '30 days'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={period === value}
                  onClick={() => setPeriod(value)}
                  className={value === period ? 'selected' : ''}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="dashboard-chart-slot">
            {activityState.loading ? (
              <DashboardSectionMessage loading>Loading activity trend…</DashboardSectionMessage>
            ) : activityState.error ? (
              <DashboardSectionMessage error={activityState.error} onRetry={loadActivity} />
            ) : chart.length ? (
              <TrendChart data={chart} metric={metric} label={metricLabel} />
            ) : (
              <Empty
                icon={Footprints}
                title="No activity in this period"
                copy="Log an activity to see your real daily trend."
                action={
                  <Link className="text-link" to="/app/activity">
                    Log activity <ArrowRight size={14} />
                  </Link>
                }
              />
            )}
          </div>
        </section>
        <article className="panel today-activity-spotlight">
          <div className="panel-heading">
            <div>
              <span className="muted-label">TODAY</span>
              <h2>Daily steps</h2>
            </div>
            <span className="stat-icon">
              <Footprints size={17} />
            </span>
          </div>
          <div className="step-focus-content">
            <StepRing
              steps={summaryState.loading || summaryState.error ? null : todaySteps}
              goal={summaryState.loading || summaryState.error ? null : stepGoal}
              percentage={summaryState.loading || summaryState.error ? null : stepPercent}
            />
            <div className="step-focus-copy">
              <span>DAILY STEP GOAL</span>
              {summaryState.loading ? (
                <>
                  <b>Loading step summary…</b>
                  <p></p>
                </>
              ) : summaryState.error ? (
                <>
                  <b>Step summary unavailable</b>
                  <p>Retry the health and activity summary above.</p>
                </>
              ) : stepGoal == null ? (
                <>
                  <b>Set a step goal</b>
                  <p>Choose a daily target to track your progress.</p>
                </>
              ) : (
                <>
                  <b>{finiteDisplay(stepGoal)} steps</b>
                  <p>
                    {stepPercent == null
                      ? 'Progress unavailable'
                      : `${finiteDisplay(stepPercent)}% of your goal`}
                    {summary?.steps_remaining == null
                      ? ''
                      : ` · ${finiteDisplay(summary.steps_remaining)} remaining`}
                  </p>
                </>
              )}
              <Link to="/app/activity" className="text-link">
                Manage steps <ArrowUpRight size={14} />
              </Link>
            </div>
          </div>
        </article>
      </section>
      <article className="panel weight-focus-panel">
        <div className="panel-heading">
          <div>
            <span className="muted-label">WEIGHT PROGRESS</span>
            <h2>{goal?.goal_label || 'Your weight'}</h2>
          </div>
          <Link to="/app/goals" className="text-link">
            Manage weight <ArrowUpRight size={14} />
          </Link>
        </div>
        {goalState.loading || goalState.error ? (
          <DashboardSectionMessage
            loading={goalState.loading}
            error={goalState.error}
            onRetry={loadGoal}
          >
            Loading weight progress…
          </DashboardSectionMessage>
        ) : (
          <>
            <div className="weight-focus-content">
              <div className="weight-current">
                <span>{goal ? 'CURRENT WEIGHT' : 'PROFILE WEIGHT'}</span>
                <div>
                  <b>{finiteDisplay(currentWeight, 1)}</b>
                  <i>kg</i>
                </div>
                <small>{goal ? 'Current profile value' : 'Profile value · not a dated weigh-in'}</small>
              </div>
              {goal ? (
                <div className="weight-target">
                  <div className="weight-target-top">
                    <div>
                      <span>TARGET</span>
                      <b>
                        {finiteDisplay(progress?.target_weight_kg, 1)} <i>kg</i>
                      </b>
                    </div>
                    <span className="weight-goal-tag">
                      <Target size={13} />
                      {goal.goal_label}
                    </span>
                  </div>
                  {progress?.progress_percentage == null ? (
                    <>
                      <div className="weight-maintenance-line">
                        <span>MAINTENANCE PLAN</span>
                        <b>{progress?.maintenance_status?.replace('_', ' ') || 'active'}</b>
                      </div>
                      <p>
                        Change from start:{' '}
                        {progress?.weight_change_kg == null
                          ? 'Not enough weigh-ins'
                          : `${Number(progress.weight_change_kg) > 0 ? '+' : ''}${finiteDisplay(progress.weight_change_kg, 1)} kg`}
                      </p>
                    </>
                  ) : (
                    <>
                      <div
                        className="goal-progress-track"
                        role="progressbar"
                        aria-label="Weight goal progress"
                        aria-valuenow={Math.round(Number(progress.progress_percentage) || 0)}
                        aria-valuemin="0"
                        aria-valuemax="100"
                      >
                        <span
                          style={{
                            width: `${Math.min(100, Math.max(0, Number(progress.progress_percentage) || 0))}%`,
                          }}
                        />
                      </div>
                      <div className="weight-target-meta">
                        <b>{finiteDisplay(progress.progress_percentage)}% complete</b>
                        <span>{finiteDisplay(progress.remaining_to_target_kg, 1)} kg remaining</span>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <div className="weight-target weight-history-summary">
                  <div>
                    <span>WEIGH-IN HISTORY</span>
                    <b>
                      {weightHistoryCount ? `${weightHistoryCount} recorded` : 'No dated weigh-ins yet'}
                    </b>
                  </div>
                  <p>
                    {weeklyWeightChange == null
                      ? 'Log measurements over time to see a real weekly trend.'
                      : `Weekly change ${Number(weeklyWeightChange) > 0 ? '+' : ''}${finiteDisplay(weeklyWeightChange, 1)} kg, from recorded weigh-ins.`}
                  </p>
                </div>
              )}
            </div>
            <div className="weight-focus-footer">
              <span>
                <Activity size={14} />
                {weeklyWeightChange == null
                  ? 'Trend appears after dated measurements'
                  : `Weekly change ${Number(weeklyWeightChange) > 0 ? '+' : ''}${finiteDisplay(weeklyWeightChange, 1)} kg`}
              </span>
              <Link to="/app/goals">
                View weight history <ArrowRight size={14} />
              </Link>
            </div>
          </>
        )}
      </article>

      <div className="dashboard-side-stack">
        <section className="panel recent-activity-panel">
          <div className="panel-heading">
            <div>
              <span className="muted-label">LATEST RECORDS</span>
              <h2>Recent activity</h2>
            </div>
            <Link to="/app/history" className="text-link">
              History <ArrowUpRight size={14} />
            </Link>
          </div>
          {fitnessState.loading ? (
            <DashboardSectionMessage loading>Loading recent activity…</DashboardSectionMessage>
          ) : fitnessState.error ? (
            <DashboardSectionMessage error={fitnessState.error} onRetry={loadFitness} />
          ) : recent.length ? (
            <div className="dashboard-recent-list">
              {recent.slice(0, 4).map((row, index) => (
                <article key={row.record_id ?? `${row.record_date || 'record'}-${index}`}>
                  <span className="dashboard-recent-icon">
                    {row.record_type === 'workout' ? (
                      <Dumbbell size={15} />
                    ) : row.record_type === 'cardio' ? (
                      <Bike size={15} />
                    ) : (
                      <Footprints size={15} />
                    )}
                  </span>
                  <div>
                    <b>
                      {row.record_type === 'workout'
                        ? row.workout_name || 'Workout'
                        : row.record_type === 'cardio'
                          ? `${row.activity_type || 'Cardio'} session`
                          : 'Daily steps'}
                    </b>
                    <small>
                      {isIsoDate(row.record_date)
                        ? new Date(`${row.record_date}T12:00:00`).toLocaleDateString('en', {
                            month: 'short',
                            day: 'numeric',
                          })
                        : 'Date unavailable'}{' '}
                      ·{' '}
                      {row.record_type === 'daily'
                        ? `${finiteDisplay(row.steps)} steps`
                        : row.workout_minutes == null
                          ? 'Duration not recorded'
                          : `${finiteDisplay(row.workout_minutes)} min`}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              icon={Activity}
              title="No recent activity"
              copy="No recent records yet."
              action={
                <Link className="text-link" to="/app/history">
                  View history <ArrowRight size={14} />
                </Link>
              }
            />
          )}
        </section>
        <section className="panel recent-workouts-panel dashboard-workouts">
          <div className="panel-heading">
            <div>
              <span className="muted-label">RECENT SESSIONS</span>
              <h2>Recent workouts</h2>
            </div>
            <Link to="/app/activity" className="text-link">
              Log a workout <ArrowUpRight size={14} />
            </Link>
          </div>
          {workoutsState.loading ? (
            <DashboardSectionMessage loading>Loading recent workouts…</DashboardSectionMessage>
          ) : workoutsState.error ? (
            <DashboardSectionMessage error={workoutsState.error} onRetry={loadWorkouts} />
          ) : recentWorkouts.length ? (
            <div className="dashboard-workout-list">
              {recentWorkouts.map((row, index) => (
                <article key={row.record_id ?? `workout-${index}`}>
                  <span className="dashboard-recent-icon">
                    <Dumbbell size={15} />
                  </span>
                  <div>
                    <b>{row.workout_name || 'Workout'}</b>
                    <small>
                      {row.workout_category?.replaceAll('_', ' ') || 'Workout'} ·{' '}
                      {row.workout_minutes == null ? '—' : finiteDisplay(row.workout_minutes)} min ·{' '}
                      {isIsoDate(row.record_date) ? row.record_date : 'Date unavailable'}
                    </small>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              icon={Dumbbell}
              title="No workouts recorded"
              copy="No recorded sessions yet."
              action={
                <Link className="text-link" to="/app/activity">
                  Open workouts <ArrowRight size={14} />
                </Link>
              }
            />
          )}
        </section>
      </div>
      <section className="dashboard-section all-time-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="muted-label">ALL-TIME TOTALS</span>
            <h2>Recorded activity</h2>
          </div>
          <span className="dashboard-period-note">Across all recorded dates</span>
        </div>
        <div className="stats-grid all-time-grid">
          <MetricCard
            icon={Footprints}
            label="TOTAL STEPS"
            value={summaryState.loading || summaryState.error ? '—' : finiteDisplay(summary?.steps)}
            note="All recorded days"
            tone="blue"
          />
          <MetricCard
            icon={Activity}
            label="TOTAL DISTANCE"
            value={
              summaryState.loading || summaryState.error ? '—' : finiteDisplay(summary?.distance, 1)
            }
            unit=" km"
            note="All recorded cardio"
            tone="orange"
          />
          <MetricCard
            icon={Timer}
            label="TOTAL EXERCISE TIME"
            value={
              summaryState.loading || summaryState.error ? '—' : finiteDisplay(summary?.workout_minutes)
            }
            unit=" min"
            note="All recorded activity"
            tone="pink"
          />
          <MetricCard
            icon={Flame}
            label="EXERCISE CALORIES"
            value={
              summaryState.loading || summaryState.error ? '—' : finiteDisplay(summary?.calories_burned)
            }
            unit=" kcal"
            note="Manually recorded only"
          />
        </div>
      </section>
    </div>
  )
}
