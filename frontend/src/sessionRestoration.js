export const SESSION_RESTORE_TIMEOUT = 70000
export const SESSION_WAKE_MESSAGE_DELAY = 15000

export function restoreSession(request, onWake, delay = SESSION_WAKE_MESSAGE_DELAY) {
  const timer = window.setTimeout(onWake, delay)
  const promise = Promise.resolve().then(request).finally(() => window.clearTimeout(timer))
  return promise
}
