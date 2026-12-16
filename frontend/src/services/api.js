import axios from 'axios'
import { shouldClearAuthentication, shouldRetryRequest, toApiError } from '../apiErrors.js'
import { SESSION_RESTORE_TIMEOUT } from '../sessionRestoration.js'
import { getRecentWorkoutsWithFallback, normalizeFitnessHistoryResponse } from '../fitnessApi.js'

export const API_BASE = import.meta.env?.PROD
  ? '/api'
  : import.meta.env?.VITE_API_URL || 'http://localhost:5000/api'
// Allow for a delayed upstream response plus the database operation.
// Writes must never be replayed automatically, even on timeout.
const api = axios.create({ baseURL: API_BASE, timeout: 35000, withCredentials: true })
let csrfToken = null
let csrfRequest = null
let sessionVersion = 0

api.interceptors.request.use(async (config) => {
  if (['post', 'put', 'patch', 'delete'].includes((config.method || 'get').toLowerCase())) {
    pending.clear()
    if (!csrfToken) {
      csrfRequest ||= api
        .get('/auth/csrf')
        .then((res) => {
          csrfToken = res.data.csrf_token
          return csrfToken
        })
        .finally(() => {
          csrfRequest = null
        })
      await csrfRequest
    }
    config.headers['X-CSRF-Token'] = csrfToken
  }
  return config
})

api.interceptors.response.use(
  (res) => {
    if (res.config.method !== 'get') pending.clear()
    const path = res.config.url
    if (path === '/auth/me' && res.config.sessionVersion === sessionVersion) {
      // Never let a late session check undo a newer login, password change or logout.
      csrfToken ||= res.headers?.['x-csrf-token'] || null
    } else if (path === '/auth/login' || path === '/settings/password') {
      // Both operations rotate the session. Older backends still use the
      // normal /auth/csrf bootstrap on the next write.
      sessionVersion++
      csrfToken = res.headers?.['x-csrf-token'] || null
    } else if (['/auth/logout', '/auth/reset-password', '/settings/account'].includes(path)) {
      sessionVersion++
      csrfToken = null
    }
    return res.data
  },
  async (error) => {
    // A nested CSRF read has already handled its own retry and error mapping.
    if (!axios.isAxiosError(error)) return Promise.reject(error)
    const config = error.config
    if (
      config &&
      shouldRetryRequest(config.method, error, config.__retryCount || 0, config.retry !== false)
    ) {
      config.__retryCount = (config.__retryCount || 0) + 1
      await new Promise((resolve) => setTimeout(resolve, 500))
      return api.request(config)
    }
    if (
      !config?.restoringSession &&
      shouldClearAuthentication(error.response?.status, error.config?.url || '')
    ) {
      sessionVersion++
      csrfToken = null
      window.dispatchEvent(new Event('fittrack:unauthorized'))
    }
    if (error.response?.data?.error?.code === 'csrf_failed') csrfToken = null
    return Promise.reject(toApiError(error, error.config?.url || ''))
  },
)

// Only share identical pending reads. A write invalidates all earlier reads,
// including requests made by the previous session.
const pending = new Map()
function read(path, config) {
  const key = JSON.stringify([path, config])
  if (pending.has(key)) return pending.get(key)
  const request = api.get(path, config).finally(() => {
    if (pending.get(key) === request) pending.delete(key)
  })
  pending.set(key, request)
  return request
}

export const authApi = {
  providers: () => read('/auth/providers'),
  me: (restoringSession = false) =>
    read('/auth/me', { timeout: SESSION_RESTORE_TIMEOUT, retry: false, restoringSession, sessionVersion }),
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  logout: () => api.post('/auth/logout'),
  forgot: (data) => api.post('/auth/forgot-password', data),
  reset: (data) => api.post('/auth/reset-password', data),
}
export const getProfile = () => read('/profile')
export const saveProfile = (data) => api.put('/profile', data)
export const getGoal = () => read('/goals')
export const saveGoal = (data) => api.put('/goals', data)
export const setGoalStatus = (status) => api.patch('/goals/status', { status })
export const getWeightHistory = (params) => read('/weight', { params })
export const addWeight = (data) => api.post('/weight', data)
export const updateWeight = (recordId, data) => api.put(`/weight/${recordId}`, data)
export const deleteWeight = (recordId) => api.delete(`/weight/${recordId}`)
export const getSummary = () => read('/dashboard/summary')
export const getActivity = (period) => read('/dashboard/activity', { params: { period } })
export const getFitness = async (params) =>
  normalizeFitnessHistoryResponse(await read('/fitness/history', { params }), params)
export const getRecentWorkouts = (params) =>
  getRecentWorkoutsWithFallback(
    params,
    (requestParams) => read('/fitness/recent-workouts', { params: requestParams }),
    (requestParams) => read('/fitness/history', { params: requestParams }),
  )
export const createFitness = (data) => api.post('/fitness', data)
export const updateFitness = (recordId, data) => api.put(`/fitness/${recordId}`, data)
export const deleteFitness = (recordId) => api.delete(`/fitness/${recordId}`)
export const saveDailyStepGoal = (daily_step_goal) => api.put('/fitness/step-goal', { daily_step_goal })
export const changePassword = (data) => api.put('/settings/password', data)
export const deleteAccount = (data) =>
  api.delete('/settings/account', { data: { ...data, confirmation: 'DELETE' } })
