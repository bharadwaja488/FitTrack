import { useState, useMemo, useRef, useCallback, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  CalendarDays,
  Footprints,
  Gauge,
  History as HistoryIcon,
  Pencil,
  Target,
  Trash2,
} from 'lucide-react'
import {
  addWeight,
  deleteWeight,
  getGoal,
  getProfile,
  getWeightHistory,
  saveGoal,
  setGoalStatus,
  updateWeight,
} from './services/api'
import { beginSubmission, finishSubmission } from './submissionGuard'
import { Empty, MetricCard, PageTitle, today } from './UI'
import TrendChart from './TrendChart'
import { applyConfirmedWeight } from './weightHistory'
export default function GoalsWeight({ notify }) {
  const [profile, setProfile] = useState(null)
  const [goalData, setGoalData] = useState(null)
  const [records, setRecords] = useState([])
  const [goalForm, setGoalForm] = useState({
    goal_type: 'weight_loss',
    target_weight_kg: '',
    calorie_adjustment: '300',
    confirm_calorie_target: false,
  })
  const [weightForm, setWeightForm] = useState({ weight_kg: '', recorded_at: today() })
  const [editing, setEditing] = useState(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const loadId = useRef(0)
  const goalBusy = busy || loading || Boolean(loadError)
  const submissionLock = useRef(false)
  const goalFormInitialized = useRef(false)

  const load = useCallback(async () => {
    const id = ++loadId.current
    setLoading(true)
    setLoadError('')
    try {
      const [profileResponse, goalResponse, weightResponse] = await Promise.all([
        getProfile(),
        getGoal(),
        getWeightHistory(),
      ])
      if (id !== loadId.current) return
      const nextProfile = profileResponse.data.profile
      const nextGoalData = goalResponse.data
      setProfile(nextProfile)
      setGoalData(nextGoalData)
      setRecords(weightResponse.data.records)
      // StrictMode can start this initial load twice. Initialize the editable
      // form once so a slower duplicate response cannot overwrite user edits.
      if (!goalFormInitialized.current) {
        goalFormInitialized.current = true
        setGoalForm((current) => ({
          ...current,
          goal_type: nextGoalData.goal?.goal_type || current.goal_type,
          target_weight_kg: nextGoalData.goal
            ? String(nextGoalData.goal.target_weight_kg)
            : String(nextGoalData.current_weight_kg ?? nextProfile?.weight ?? ''),
          calorie_adjustment: nextGoalData.goal
            ? String(nextGoalData.goal.calorie_adjustment)
            : current.calorie_adjustment,
          confirm_calorie_target: Boolean(nextGoalData.goal?.daily_calorie_target),
        }))
      }
    } catch (requestError) {
      if (id === loadId.current) setLoadError(requestError.message)
    } finally {
      if (id === loadId.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    return () => { loadId.current++ }
  }, [load])

  const goal = goalData?.goal
  const progress = goalData?.progress
  const currentWeight = goalData?.current_weight_kg ?? profile?.weight
  const adjustment = Number(goalForm.calorie_adjustment)
  const suggestedCalories =
    profile?.tdee == null
      ? null
      : goalForm.goal_type === 'maintenance'
        ? Number(profile.tdee)
        : Number.isFinite(adjustment)
          ? Number(profile.tdee) + (goalForm.goal_type === 'weight_loss' ? -adjustment : adjustment)
          : null
  const formatWeight = (value) => (value == null ? '—' : Number(value).toFixed(1))
  const formatChange = (value) =>
    value == null
      ? 'Not enough history'
      : `${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(1)} kg`
  const chartRows = useMemo(
    () =>
      records
        .slice()
        .reverse()
        .map((record) => ({
          ...record,
          day: String(record.recorded_at).slice(5, 10),
        })),
    [records],
  )

  const changeGoalType = (event) => {
    const goalType = event.target.value
    setGoalForm((current) => ({
      ...current,
      goal_type: goalType,
      target_weight_kg:
        goalType === 'maintenance' ? String(currentWeight ?? '') : current.target_weight_kg,
      calorie_adjustment: goalType === 'weight_loss' ? '300' : goalType === 'maintenance' ? '0' : '200',
      confirm_calorie_target: false,
    }))
    setError('')
  }

  const submitGoal = async (event) => {
    event.preventDefault()
    if (goalBusy || !beginSubmission(submissionLock)) return
    setError('')
    if (
      goal &&
      !window.confirm(
        'Starting a new goal will reset its starting weight to your current weight. Continue?',
      )
    ) {
      finishSubmission(submissionLock)
      return
    }
    setBusy(true)
    try {
      const response = await saveGoal({
        goal_type: goalForm.goal_type,
        target_weight_kg: goalForm.target_weight_kg === '' ? null : Number(goalForm.target_weight_kg),
        calorie_adjustment: Number(goalForm.calorie_adjustment),
        confirm_calorie_target: goalForm.confirm_calorie_target,
      })
      setGoalData(response.data)
      const savedGoal = response.data.goal
      if (savedGoal) {
        goalFormInitialized.current = true
        setGoalForm({
          goal_type: savedGoal.goal_type,
          target_weight_kg: String(savedGoal.target_weight_kg),
          calorie_adjustment: String(savedGoal.calorie_adjustment),
          confirm_calorie_target: savedGoal.daily_calorie_target != null,
        })
      }
      notify(goal ? 'Your fitness goal was restarted.' : 'Your fitness goal was saved.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  const saveWeight = async (event) => {
    event.preventDefault()
    if (!beginSubmission(submissionLock)) return
    setError('')
    setBusy(true)
    try {
      const { data } = await addWeight({
        weight_kg: Number(weightForm.weight_kg), recorded_at: weightForm.recorded_at,
      })
      setRecords(current => applyConfirmedWeight(current, data.record))
      setWeightForm({ weight_kg: '', recorded_at: today() })
      notify('Weight entry saved')
      void load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  const saveCorrection = async (event) => {
    event.preventDefault()
    if (!beginSubmission(submissionLock)) return
    setError('')
    setBusy(true)
    try {
      const { data } = await updateWeight(editing.record_id, {
        weight_kg: Number(editing.weight_kg),
        recorded_at: editing.recorded_at,
      })
      setRecords(current => applyConfirmedWeight(current, data.record))
      setEditing(null)
      notify('Weight entry corrected')
      void load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  const removeWeight = async (recordId) => {
    if (!window.confirm('Delete this weight entry? This cannot be undone.')) return
    if (!beginSubmission(submissionLock)) return
    setError('')
    setBusy(true)
    try {
      await deleteWeight(recordId)
      setRecords(current => current.filter(record => record.record_id !== recordId))
      notify('Weight entry deleted')
      void load()
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  const changeStatus = async (status) => {
    if (status === 'cancelled' && !window.confirm('Cancel this fitness goal?')) return
    if (!beginSubmission(submissionLock)) return
    setError('')
    setBusy(true)
    try {
      const response = await setGoalStatus(status)
      setGoalData(response.data)
      notify(
        status === 'paused' ? 'Goal paused' : status === 'active' ? 'Goal resumed' : 'Goal cancelled',
      )
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      finishSubmission(submissionLock)
      setBusy(false)
    }
  }

  if (loading && !profile) {
    return (
      <div className="page-wrap">
        <div className="loading-panel">
          <span className="spinner" /> Loading your goal and weight history…
        </div>
      </div>
    )
  }

  return (
    <div className="page-wrap">
      <PageTitle
        eyebrow="YOUR PERSONAL PLAN"
        title="Goals & Weight"
        copy="Set a goal, review its calorie assumptions, and track real weigh-ins."
      />
      {error && (
        <div className="form-error page-error" role="alert">
          {error}
        </div>
      )}
      {profile && loadError && (
        <div className="form-error page-error" role="alert">
          Progress may be out of date. {loadError}{' '}
          <button className="text-link" onClick={load}>Refresh progress</button>
        </div>
      )}
      {!profile ? (
        loadError ? (
          <section className="panel">
            <p role="alert">Unable to load your profile, goals and weight history. {loadError}</p>
            <button className="button button-primary" onClick={load}>
              Try again
            </button>
          </section>
        ) : (
          <Empty
            icon={Target}
            title="Complete your profile first"
            copy="Your profile provides the health and maintenance estimates used for goal setup."
            action={
              <Link to="/app/profile" className="button button-ghost">
                Review profile
              </Link>
            }
          />
        )
      ) : (
        <>
          <div className="goals-layout">
            <section className="panel editor-panel goal-editor">
              <div className="panel-heading">
                <div>
                  <span className="muted-label">FITNESS GOAL</span>
                  <h2>{goal ? 'Review your plan' : 'Choose your direction'}</h2>
                </div>
                <span className="stat-icon">
                  <Target size={17} />
                </span>
              </div>
              <form className="form-stack personal-form" onSubmit={submitGoal}>
                <label>
                  Goal type
                  <select value={goalForm.goal_type} onChange={changeGoalType} disabled={busy}>
                    <option value="weight_loss">Weight loss</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="weight_gain">Weight gain</option>
                    <option value="muscle_building">Muscle building</option>
                  </select>
                </label>
                <label>
                  Target weight <i>kg</i>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    step="0.1"
                    value={goalForm.target_weight_kg}
                    onChange={(event) => {
                      const targetWeight = event.currentTarget.value
                      setGoalForm((current) => ({ ...current, target_weight_kg: targetWeight }))
                    }}
                    required={goalForm.goal_type !== 'maintenance'}
                    readOnly={goalForm.goal_type === 'maintenance'}
                    disabled={busy}
                  />
                  <small className="field-note">
                    {goalForm.goal_type === 'weight_loss'
                      ? 'Choose a target below your current weight.'
                      : ['weight_gain', 'muscle_building'].includes(goalForm.goal_type)
                        ? 'Choose a target above your current weight.'
                        : 'Maintenance uses your current weight.'}{' '}
                    Starting weight is captured from your profile ({formatWeight(currentWeight)} kg) when
                    saved.
                  </small>
                </label>
                {goalForm.goal_type !== 'maintenance' && (
                  <label>
                    Daily calorie adjustment <i>kcal</i>
                    <input
                      type="number"
                      min="100"
                      max={goalForm.goal_type === 'weight_loss' ? '500' : '300'}
                      step="25"
                      value={goalForm.calorie_adjustment}
                      onChange={(event) => {
                        const adjustment = event.currentTarget.value
                        setGoalForm((current) => ({
                          ...current,
                          calorie_adjustment: adjustment,
                          confirm_calorie_target: false,
                        }))
                      }}
                      required
                      disabled={busy}
                    />
                    <small className="field-note">
                      {goalForm.goal_type === 'weight_loss'
                        ? 'Conservative estimated deficit: 100–500 kcal/day. Default suggestion: 300.'
                        : 'Modest estimated surplus: 100–300 kcal/day. Default suggestion: 200.'}
                    </small>
                  </label>
                )}
                <div className="goal-calorie-preview">
                  <span className="muted-label">ESTIMATED DAILY INTAKE</span>
                  <strong>
                    {suggestedCalories == null ? '—' : Math.round(suggestedCalories).toLocaleString()}{' '}
                    <small>kcal/day</small>
                  </strong>
                  <p>
                    {goalForm.goal_type === 'maintenance'
                      ? 'Maintenance estimate equals your current TDEE.'
                      : `TDEE ${goalForm.goal_type === 'weight_loss' ? 'minus' : 'plus'} ${Number.isFinite(adjustment) ? adjustment : '—'} kcal/day for this ${goalForm.goal_type === 'muscle_building' ? 'muscle-building' : goalForm.goal_type === 'weight_gain' ? 'weight-gain' : 'weight-loss'} estimate.`}
                  </p>
                  {goal?.daily_calorie_target != null && (
                    <p>
                      Saved target · {Math.round(goal.daily_calorie_target).toLocaleString()} kcal/day
                    </p>
                  )}
                </div>
                <label className="goal-confirm">
                  <input
                    type="checkbox"
                    checked={goalForm.confirm_calorie_target}
                    onChange={(event) => {
                      const confirmed = event.currentTarget.checked
                      setGoalForm((current) => ({ ...current, confirm_calorie_target: confirmed }))
                    }}
                    disabled={busy}
                  />
                  I reviewed and confirm this estimated intake target.
                </label>
                <small className="field-note">
                  This estimate is for tracking only. Weight changes alone cannot tell you how much
                  muscle you gained.
                </small>
                <button className="button button-primary form-submit" disabled={goalBusy}>
                  {busy ? 'Saving…' : goal ? 'Update goal' : 'Save goal'}
                </button>
              </form>
              {goal && (
                <div className="goal-status-controls">
                  <span className={`goal-status status-${goal.status}`}>
                    {goal.status.replace('_', ' ')}
                  </span>
                  {goal.status === 'active' && (
                    <button className="text-link" disabled={goalBusy} onClick={() => changeStatus('paused')}>
                      Pause
                    </button>
                  )}
                  {goal.status === 'paused' && (
                    <button className="text-link" disabled={goalBusy} onClick={() => changeStatus('active')}>
                      Resume
                    </button>
                  )}
                  {!['completed', 'cancelled'].includes(goal.status) && (
                    <button
                      className="text-link goal-cancel"
                      disabled={goalBusy}
                      onClick={() => changeStatus('cancelled')}
                    >
                      Cancel goal
                    </button>
                  )}
                </div>
              )}
            </section>

            <div className="weight-column">
              {' '}
              <section className="panel editor-panel goal-editor">
                <div className="panel-heading">
                  <div>
                    <span className="muted-label">WEIGHT ENTRY</span>
                    <h2>Log a weigh-in</h2>
                  </div>
                  <span className="stat-icon">
                    <Gauge size={17} />
                  </span>
                </div>
                <form className="form-stack personal-form" onSubmit={saveWeight}>
                  <label>
                    Weight <i>kg</i>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      max="500"
                      step="0.01"
                      value={weightForm.weight_kg}
                      onChange={(event) =>
                        setWeightForm((current) => ({ ...current, weight_kg: event.target.value }))
                      }
                      placeholder="e.g. 72.5"
                      required
                    />
                  </label>
                  <label>
                    Recorded date
                    <input
                      type="date"
                      value={weightForm.recorded_at}
                      onChange={(event) =>
                        setWeightForm((current) => ({ ...current, recorded_at: event.target.value }))
                      }
                      required
                    />
                  </label>
                  <small className="field-note" role="status">
                    {loading ? 'Updating goal and progress…' : 'Only dated weigh-ins appear in your history.'}
                  </small>
                  <button className="button button-primary form-submit" disabled={busy}>
                    Save weight
                  </button>
                </form>
              </section>{' '}
              <section className="panel history-chart weight-history-chart">
                <div className="panel-heading">
                  <div>
                    <span className="muted-label">YOUR MEASUREMENTS</span>
                    <h2>Weight history</h2>
                  </div>
                  <span className="muted-label">{records.length} ENTRIES</span>
                </div>
                {chartRows.length ? (
                  <TrendChart data={chartRows} metric="weight_kg" label="Weight" />
                ) : (
                  <Empty
                    icon={Gauge}
                    title="No weight history yet"
                    copy="Log a weigh-in to start a real history. Your current profile weight is not treated as a dated measurement."
                  />
                )}
              </section>
            </div>
          </div>

          {goal && progress && (
            <section className="stats-grid goal-progress-grid">
              <MetricCard
                icon={Gauge}
                label="STARTING WEIGHT"
                value={formatWeight(progress.starting_weight_kg)}
                unit=" kg"
                note={new Date(goal.created_at.replace(' ', 'T')).toLocaleDateString()}
                tone="violet"
              />
              <MetricCard
                icon={Activity}
                label="CURRENT WEIGHT"
                value={formatWeight(progress.current_weight_kg)}
                unit=" kg"
                note="Latest value in your profile"
              />
              <MetricCard
                icon={Target}
                label="TARGET WEIGHT"
                value={formatWeight(progress.target_weight_kg)}
                unit=" kg"
                note={goal.goal_label}
                tone="blue"
              />
              <MetricCard
                icon={Activity}
                label={
                  goal.goal_type === 'maintenance'
                    ? 'CHANGE FROM START'
                    : goal.goal_type === 'weight_loss'
                      ? 'TOTAL WEIGHT LOST'
                      : 'TOTAL WEIGHT GAINED'
                }
                value={formatWeight(
                  goal.goal_type === 'maintenance'
                    ? progress.weight_change_kg
                    : goal.goal_type === 'weight_loss'
                      ? progress.total_weight_lost_kg
                      : progress.total_weight_gained_kg,
                )}
                unit=" kg"
                note="Change from the goal starting weight"
                tone="pink"
              />
              <MetricCard
                icon={Gauge}
                label={
                  goal.goal_type === 'maintenance' ? 'DEVIATION FROM TARGET' : 'REMAINING TO TARGET'
                }
                value={formatWeight(progress.remaining_to_target_kg)}
                unit=" kg"
                note={
                  goal.goal_type === 'maintenance'
                    ? progress.maintenance_status === 'stable'
                      ? 'Within 0.5 kg of target'
                      : progress.maintenance_status?.replace('_', ' ')
                    : `${formatWeight(progress.progress_percentage)}% complete`
                }
                tone="orange"
              />
              <MetricCard
                icon={Footprints}
                label="WEEKLY WEIGHT CHANGE"
                value={formatChange(progress.weekly_weight_change_kg)}
                note="Compared with a logged measurement 7–14 days before latest"
                tone="pink"
              />
              <MetricCard
                icon={CalendarDays}
                label="MONTHLY WEIGHT CHANGE"
                value={formatChange(progress.monthly_weight_change_kg)}
                note="Compared with a logged measurement 30–37 days before latest"
                tone="violet"
              />
            </section>
          )}
          {!goal && progress && (
            <section className="stats-grid goal-progress-grid">
              <MetricCard
                icon={Activity}
                label="CURRENT WEIGHT"
                value={formatWeight(currentWeight)}
                unit=" kg"
                note="From your personal profile"
              />
              <MetricCard
                icon={Footprints}
                label="WEEKLY WEIGHT CHANGE"
                value={formatChange(progress.weekly_weight_change_kg)}
                note="Requires real measurements 7–14 days apart"
                tone="pink"
              />
              <MetricCard
                icon={CalendarDays}
                label="MONTHLY WEIGHT CHANGE"
                value={formatChange(progress.monthly_weight_change_kg)}
                note="Requires real measurements 30–37 days apart"
                tone="violet"
              />
            </section>
          )}

          <section className="panel records-panel">
            <div className="panel-heading">
              <div>
                <span className="muted-label">WEIGH-INS</span>
                <h2>Recorded weights</h2>
              </div>
            </div>
            {records.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>RECORDED</th>
                      <th>WEIGHT</th>
                      <th>ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) =>
                      editing?.record_id === record.record_id ? (
                        <tr key={record.record_id}>
                          <td>
                            <input
                              aria-label="Correct date"
                              type="date"
                              value={editing.recorded_at}
                              onChange={(event) =>
                                setEditing({ ...editing, recorded_at: event.target.value })
                              }
                            />
                          </td>
                          <td>
                            <input
                              aria-label="Correct weight"
                              type="number"
                              min="1"
                              max="500"
                              step="0.01"
                              value={editing.weight_kg}
                              onChange={(event) =>
                                setEditing({ ...editing, weight_kg: event.target.value })
                              }
                            />
                          </td>
                          <td>
                            <button className="text-link" disabled={busy} onClick={saveCorrection}>
                              Save
                            </button>
                            <button className="text-link" onClick={() => setEditing(null)}>
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ) : (
                        <tr key={record.record_id}>
                          <td>{String(record.recorded_at).slice(0, 16)}</td>
                          <td>{Number(record.weight_kg).toFixed(2)} kg</td>
                          <td>
                            <button
                              className="text-link"
                              aria-label="Edit weight"
                              disabled={busy}
                              onClick={() =>
                                setEditing({
                                  record_id: record.record_id,
                                  weight_kg: String(record.weight_kg),
                                  recorded_at: String(record.recorded_at).slice(0, 10),
                                })
                              }
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              className="text-link goal-delete"
                              aria-label="Delete weight"
                              disabled={busy}
                              onClick={() => removeWeight(record.record_id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty
                icon={HistoryIcon}
                title="No weigh-ins to show"
                copy="Entries appear here after you log a weight."
              />
            )}
          </section>
        </>
      )}
    </div>
  )
}
