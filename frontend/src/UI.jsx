import { Link } from 'react-router-dom'
import { Activity } from 'lucide-react'
export function Brand() {
  return (
    <Link to="/" className="brand">
      <img width="36" height="36" src="/favicon.svg" alt="" />
      FitTrack
    </Link>
  )
}
export const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function PageTitle({ eyebrow, title, copy, action }) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {action}
    </div>
  )
}
export function MetricCard({ icon: Icon, label, value, unit = '', note = '', tone = '' }) {
  return (
    <article className="stat-card">
      <div className="stat-top">
        <span className={`stat-icon ${tone}`}>
          <Icon size={17} />
        </span>
        <span className="stat-kicker">{label}</span>
      </div>
      <div className="stat-value">
        {value}
        <small>{unit}</small>
      </div>
      <div className="stat-foot">{note}</div>
    </article>
  )
}
export function Empty({ icon: Icon = Activity, title, copy, action }) {
  return (
    <div className="empty-state">
      <span>
        <Icon size={20} />
      </span>
      <b>{title}</b>
      <p>{copy}</p>
      {action}
    </div>
  )
}
