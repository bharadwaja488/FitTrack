import test from 'node:test'
import assert from 'node:assert/strict'
import axios from 'axios'

test('session restore supplies the first write token and a late restore cannot undo logout', async () => {
  const original = axios.defaults.adapter
  const calls = []
  let release
  const delayed = new Promise(resolve => { release = resolve })
  axios.defaults.adapter = async config => {
    calls.push([config.url, config.headers.get('X-CSRF-Token')])
    if (config.url === '/auth/me' && calls.length > 1) await delayed
    return {
      config, status: 200, headers: { 'x-csrf-token': 'restored' },
      data: { data: { csrf_token: 'anonymous' } },
    }
  }
  try {
    const { authApi, saveGoal } = await import('../src/services/api.js?restore')
    await authApi.me(true)
    await saveGoal({})
    const late = authApi.me(true)
    await authApi.logout()
    release()
    await late
    await authApi.login({})
    assert.deepEqual(calls, [
      ['/auth/me', undefined],
      ['/goals', 'restored'],
      ['/auth/me', undefined],
      ['/auth/logout', 'restored'],
      ['/auth/csrf', undefined],
      ['/auth/login', 'anonymous'],
    ])
  } finally {
    release()
    axios.defaults.adapter = original
  }
})

test('a transient CSRF failure retries the token read, then submits login once', async () => {
  const original = axios.defaults.adapter
  const calls = []
  let offline = false
  axios.defaults.adapter = async config => {
    assert.equal(config.timeout, 35000)
    calls.push([config.method, new URL(axios.getUri(config)).pathname])
    if (offline || calls.length === 1) {
      throw new axios.AxiosError('timeout', 'ECONNABORTED', config)
    }
    if (config.method === 'post') assert.equal(config.headers.get('X-CSRF-Token'), 'test-token')
    return { config, status: 200, data: { data: { csrf_token: 'test-token' } } }
  }
  try {
    const { authApi } = await import('../src/services/api.js')
    await authApi.login({})
    assert.deepEqual(calls, [
      ['get', '/api/auth/csrf'],
      ['get', '/api/auth/csrf'],
      ['post', '/api/auth/login'],
    ])
    // A failed retry must stop the write and preserve the timeout error.
    calls.length = 0
    offline = true
    await assert.rejects(authApi.login({}), /too long to respond/)
    assert.deepEqual(calls, [
      ['get', '/api/auth/csrf'],
      ['get', '/api/auth/csrf'],
    ])
  } finally {
    axios.defaults.adapter = original
  }
})


test('session rotations supply the next CSRF token without an extra GET', async () => {
  const original = axios.defaults.adapter
  const calls = []
  axios.defaults.adapter = async config => {
    calls.push([config.url, config.headers.get('X-CSRF-Token')])
    const token = config.url === '/auth/login' ? 'session' : 'rotated'
    return {
      config, status: 200, headers: { 'x-csrf-token': token },
      data: { data: { csrf_token: 'initial' } },
    }
  }
  try {
    const { authApi, changePassword } = await import('../src/services/api.js?rotation')
    await authApi.register({})
    await authApi.login({})
    await changePassword({})
    await authApi.logout()
    assert.deepEqual(calls, [
      ['/auth/csrf', undefined],
      ['/auth/register', 'initial'],
      ['/auth/login', 'initial'],
      ['/settings/password', 'session'],
      ['/auth/logout', 'rotated'],
    ])
  } finally {
    axios.defaults.adapter = original
  }
})
