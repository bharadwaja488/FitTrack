import { useState } from 'react'
import { KeyRound, X } from 'lucide-react'
import { PageTitle } from './UI'
import { changePassword, deleteAccount } from './services/api'
import { useAuth } from './AuthContext'
export default function SettingsPage({ notify }) {
  const [form, setForm] = useState({ current_password: '', new_password: '', confirm_password: '' })
  const [typed, setTyped] = useState(''),
    [deletePassword, setDeletePassword] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const { account, setAccount } = useAuth()
  const [deleting, setDeleting] = useState(false)
  const hasPassword = Boolean(account?.has_password)
  const submit = async (e) => {
    e.preventDefault()
    setDeleting(false)
    setError('')
    if (form.new_password !== form.confirm_password) {
      setError('The new passwords don’t match.')
      return
    }
    setBusy(true)
    try {
      await changePassword(form)
      setForm({ current_password: '', new_password: '', confirm_password: '' })
      notify('Password updated')
      setAccount((current) =>
        current && current.account_id === account.account_id
          ? { ...current, has_password: true }
          : current,
      )
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }
  const remove = async () => {
    if (typed !== 'DELETE') return
    setDeleting(true)
    setBusy(true)
    setError('')
    try {
      await deleteAccount({ current_password: deletePassword })
      window.location.replace('/')
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }
  return (
    <div className="page-wrap">
      <PageTitle
        eyebrow="YOUR ACCOUNT"
        title="Settings"
        copy="Manage access and your FitTrack account."
      />
      <div className="settings-stack">
        <section className="panel setting-panel">
          <div className="panel-heading">
            <div>
              <span className="muted-label">SIGN-IN SECURITY</span>
              <h2>Change password</h2>
            </div>
            <span className="stat-icon">
              <KeyRound size={16} />
            </span>
          </div>
          <p className="dashboard-note">
            Signed in as {account.email}. Use at least 12 characters with upper and lowercase letters and
            a number.
          </p>
          <form className="form-stack setting-form" onSubmit={submit}>
            {hasPassword && (
              <label>
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={form.current_password}
                  onChange={(e) => setForm({ ...form, current_password: e.target.value })}
                  required
                />
              </label>
            )}
            <label>
              New password
              <input
                type="password"
                autoComplete="new-password"
                value={form.new_password}
                onChange={(e) => setForm({ ...form, new_password: e.target.value })}
                minLength="12"
                required
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                autoComplete="new-password"
                value={form.confirm_password}
                onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
                minLength="12"
                required
              />
            </label>
            {!deleting && error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="button button-primary" disabled={busy}>
              {busy && !deleting ? 'Saving…' : 'Update password'}
            </button>
          </form>
        </section>
        <section className="panel setting-panel danger-panel">
          <div className="panel-heading">
            <div>
              <span className="muted-label danger-label">IRREVERSIBLE</span>
              <h2>Delete account</h2>
            </div>
            <span className="danger-icon">
              <X size={17} />
            </span>
          </div>
          <p className="dashboard-note">
            This permanently deletes your account, personal profile and activity history. Your goals and
            weight records will also be deleted.
          </p>
          {hasPassword && (
            <label className="delete-confirm">
              Current password
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                autoComplete="current-password"
              />
            </label>
          )}
          <label className="delete-confirm">
            Type <b>DELETE</b> to confirm
            <input value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="DELETE" />
          </label>
          {deleting && error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button
            className="button button-danger"
            disabled={typed !== 'DELETE' || busy || (hasPassword && !deletePassword)}
            onClick={remove}
          >
            {busy && deleting ? 'Deleting…' : 'Delete my account'}
          </button>
        </section>
      </div>
    </div>
  )
}
