import { useState, useCallback, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { Footprints, CalendarDays, History as HistoryIcon, Plus } from 'lucide-react'
import { getFitness } from './services/api'
import { PageTitle, Empty } from './UI'
import TrendChart from './TrendChart'
function Records({ rows }) {
  return rows.length ? (
    <div className="table-scroll">
      <table className="activity-table">
        <thead>
          <tr>
            <th>DATE</th>
            <th>ACTIVITY</th>
            <th>STEPS</th>
            <th>DURATION</th>
            <th>DISTANCE</th>
            <th>CALORIES</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.record_id}>
              <td data-label="Date">
                {new Date(`${r.record_date}T12:00:00`).toLocaleDateString('en', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </td>
              <td data-label="Activity">
                {r.record_type === 'workout'
                  ? r.workout_name || 'Workout'
                  : r.record_type === 'cardio'
                    ? r.activity_type
                    : 'Daily steps'}
              </td>
              <td data-label="Steps">{r.steps == null ? '—' : Number(r.steps).toLocaleString()}</td>
              <td data-label="Duration">
                {r.workout_minutes == null ? '—' : `${r.workout_minutes} min`}
              </td>
              <td data-label="Distance">
                {r.distance == null ? '—' : `${Number(r.distance).toFixed(2)} km`}
              </td>
              <td data-label="Calories">
                {r.calories_burned == null ? '—' : `${Math.round(r.calories_burned)} kcal`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <Empty
      icon={Footprints}
      title="No activity recorded yet"
      copy="When you log your first activity, it will appear here."
    />
  )
}

export default function MyHistory() {
  const [rows, setRows] = useState([])
  const [range, setRange] = useState({ start: '', end: '' })
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const load = useCallback(() => {
    const currentRequest = ++requestId.current
    setLoading(true)
    getFitness({ ...range, page, per_page: 50 })
      .then((response) => {
        if (requestId.current !== currentRequest) return
        const data = response.data
        if (!Array.isArray(data?.records)) throw new Error('Activity history response was unavailable.')
        setRows(data.records)
        setTotal(data.total)
        setTotalPages(data.total_pages)
        setError('')
      })
      .catch((requestError) => {
        if (requestId.current === currentRequest) setError(requestError.message)
      })
      .finally(() => {
        if (requestId.current === currentRequest) setLoading(false)
      })
  }, [range, page])
  useEffect(() => {
    load()
    return () => {
      requestId.current += 1
    }
  }, [load])
  const chart = rows
    .filter((row) => row.steps != null)
    .reverse()
    .map((row) => ({
      ...row,
      day: new Date(`${row.record_date}T12:00:00`).toLocaleDateString('en', {
        month: 'short',
        day: 'numeric',
      }),
    }))
  return (
    <div className="page-wrap">
      <PageTitle
        eyebrow="YOUR RECORD, OVER TIME"
        title="My History"
        copy="A private record of your daily movement and workouts."
        action={
          <Link to="/app/activity" className="button button-primary">
            <Plus size={15} /> Log activity
          </Link>
        }
      />
      <div className="filter-bar panel">
        <div className="filter-title">
          <CalendarDays size={16} /> Filter your history
        </div>
        <label>
          From
          <input
            type="date"
            value={range.start}
            onChange={(event) => {
              setPage(1)
              setRange({ ...range, start: event.target.value })
            }}
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={range.end}
            onChange={(event) => {
              setPage(1)
              setRange({ ...range, end: event.target.value })
            }}
          />
        </label>
        <button
          className="text-link"
          onClick={() => {
            setPage(1)
            setRange({ start: '', end: '' })
          }}
        >
          Clear
        </button>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}{' '}
          <button className="text-link" onClick={load}>
            Try again
          </button>
        </div>
      )}
      <section className="panel history-chart">
        <div className="panel-heading">
          <div>
            <span className="muted-label">PERSONAL TREND</span>
            <h2>Recorded steps</h2>
          </div>
          <span className="muted-label">{loading || error ? '—' : `${total} ENTRIES`}</span>
        </div>
        {loading ? (
          <div className="loading-panel">
            <span className="spinner" /> Loading your activity trend…
          </div>
        ) : error ? (
          <p className="dashboard-note">The trend is unavailable until your activity history loads.</p>
        ) : chart.length ? (
          <TrendChart data={chart} metric="steps" label="Steps" />
        ) : (
          <Empty
            icon={HistoryIcon}
            title="No steps on this page"
            copy="Step entries in the table below will appear here."
          />
        )}
      </section>
      <section className="panel records-panel">
        <div className="panel-heading">
          <div>
            <span className="muted-label">YOUR ACTIVITY</span>
            <h2>History</h2>
          </div>
        </div>
        {loading ? (
          <div className="loading-panel">
            <span className="spinner" /> Loading your history…
          </div>
        ) : error ? (
          <p className="dashboard-note">Activity records are unavailable until the request succeeds.</p>
        ) : (
          <Records rows={rows} />
        )}
        {totalPages > 1 && (
          <div className="history-pagination">
            <span>
              {total} records · page {page} of {totalPages}
            </span>
            <button
              className="button button-ghost"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <button
              className="button button-ghost"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        )}
      </section>
    </div>
  )
}
