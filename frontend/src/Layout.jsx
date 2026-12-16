import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  CircleUserRound,
  Dumbbell,
  HeartPulse,
  History as HistoryIcon,
  LogOut,
  Menu,
  Settings,
  Target,
  X,
} from 'lucide-react'
import { Brand } from './UI'
import { useAuth } from './AuthContext'
const nav = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/app/profile', label: 'My Profile', icon: CircleUserRound },
  { to: '/app/health', label: 'Health Metrics', icon: HeartPulse },
  { to: '/app/goals', label: 'Goals & Weight', icon: Target },
  { to: '/app/activity', label: 'Activity Tracking', icon: Dumbbell },
  { to: '/app/history', label: 'My History', icon: HistoryIcon },
]

export function Protected({ children, needsProfile = true }) {
  const { account, loading, waking, authError, refresh } = useAuth()
  const location = useLocation()
  if (loading)
    return (
      <div className="full-loading">
        <span className="spinner" />
        {waking ? 'Waking up FitTrack. This can take up to a minute.' : 'Restoring your secure session…'}
      </div>
    )
  if (authError)
    return (
      <div className="full-loading">
        <section className="panel">
          <h2>FitTrack is temporarily unavailable</h2>
          <p>{authError}</p>
          <button className="button button-primary" onClick={refresh}>
            Try again
          </button>
        </section>
      </div>
    )
  if (!account)
    return (
      <Navigate to={needsProfile ? '/login' : '/signup'} state={{ from: location.pathname }} replace />
    )
  if (needsProfile && !account.has_profile) return <Navigate to="/onboarding" replace />
  if (!needsProfile && account.has_profile) return <Navigate to="/app" replace />
  return children
}

export function PersonalLayout() {
  const { account, signOut } = useAuth()
  const [busy, setBusy] = useState(false)
  const location = useLocation(),
    navigate = useNavigate()
  const drawer = useRef(null)
  const close = () => drawer.current?.close()
  useEffect(() => {
    close()
  }, [location])
  useEffect(() => {
    const mq = matchMedia('(min-width: 901px)')
    mq.addEventListener('change', close)
    return () => mq.removeEventListener('change', close)
  }, [])
  const logout = async () => {
    setBusy(true)
    try {
      await signOut()
      navigate('/login')
    } catch {
      navigate('/login?error=logout')
    } finally {
      setBusy(false)
    }
  }
  const title = nav.find((n) => n.to === location.pathname)?.label || 'Settings'
  const initials = account.full_name
    ?.trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase()
  const links = (
    <div className="sidebar">
      <div className="sidebar-title">
        <Brand />
        <button className="icon-button mobile-menu" onClick={close} aria-label="Close navigation">
          <X size={18} />
        </button>
      </div>
      <nav aria-label="Fitness">
        {nav.map((item) => (
          <NavLink end={item.end} key={item.to} to={item.to} onClick={close} className="nav-item">
            <item.icon size={19} />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <NavLink className="nav-item" to="/app/settings" onClick={close}>
          <Settings size={19} />
          Settings
        </NavLink>
        <button className="nav-item" onClick={logout} disabled={busy}>
          <LogOut size={19} />
          {busy ? 'Signing out…' : 'Log out'}
        </button>
        <Link className="account-switch" to="/app/profile">
          <span className="profile-avatar">{initials}</span>
          <div>
            <b>{account.full_name}</b>
            <small>Personal account</small>
          </div>
        </Link>
      </div>
    </div>
  )
  return (
    <div className="app-shell">
      <aside>{links}</aside>
      <dialog
        ref={drawer}
        aria-label="Navigation"
        onClick={(event) => {
          if (event.target === drawer.current) close()
        }}
      >
        {links}
      </dialog>
      <main className="main-area">
        <header className="topbar">
          <div className="crumb">
            <button
              className="icon-button mobile-menu"
              onClick={() => drawer.current.showModal()}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            {title}
          </div>
          <span className="top-date">
            <CalendarDays size={17} />
            {new Intl.DateTimeFormat('en', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            }).format(new Date())}
          </span>
        </header>
        <Suspense
          fallback={
            <div className="loading-panel" role="status">
              Loading {title}…
            </div>
          }
        >
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
