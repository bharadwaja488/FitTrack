import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Navigate, Routes, Route, useLocation } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { AuthProvider } from './AuthContext'
import { Landing, Signup, Login, ForgotPassword, ResetPassword } from './Public'
import { Protected, PersonalLayout } from './Layout'
const ProfileEditor = lazy(() => import('./Profile'))
const Dashboard = lazy(() => import('./Dashboard'))
const ActivityTracking = lazy(() => import('./ActivityTracking'))
const HealthMetrics = lazy(() => import('./HealthMetrics'))
const GoalsWeight = lazy(() => import('./GoalsWeight'))
const MyHistory = lazy(() => import('./MyHistory'))
const SettingsPage = lazy(() => import('./SettingsPage'))

function Toast({ message, close }) {
  useEffect(() => {
    if (!message) return
    const id = window.setTimeout(close, 4000)
    return () => window.clearTimeout(id)
  }, [message, close])
  return (
    message && (
      <div role="status" className="toast">
        <Check size={18} />
        {message.text}
        <button onClick={close} aria-label="Dismiss">
          <X size={18} />
        </button>
      </div>
    )
  )
}

export default function App() {
  const [toast, setToast] = useState(null)
  const notify = useCallback((text) => setToast({ text }), [])
  const dismiss = useCallback(() => setToast(null), [])
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <AuthProvider>
      <Suspense
        fallback={
          <div className="full-loading" role="status">
            Loading…
          </div>
        }
      >
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/signup" element={<Signup notify={notify} />} />
          <Route path="/login" element={<Login notify={notify} />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword notify={notify} />} />

          <Route
            path="/onboarding"
            element={
              <Protected needsProfile={false}>
                <ProfileEditor onboarding notify={notify} />
              </Protected>
            }
          />
          <Route
            path="/app"
            element={
              <Protected>
                <PersonalLayout />
              </Protected>
            }
          >
            <Route index element={<Dashboard />} />
            <Route path="profile" element={<ProfileEditor notify={notify} />} />
            <Route path="health" element={<HealthMetrics />} />
            <Route path="goals" element={<GoalsWeight notify={notify} />} />
            <Route path="activity" element={<ActivityTracking notify={notify} />} />
            <Route path="history" element={<MyHistory />} />
            <Route path="settings" element={<SettingsPage notify={notify} />} />
            <Route path="*" element={<Navigate to="/app" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <Toast message={toast} close={dismiss} />
    </AuthProvider>
  )
}
