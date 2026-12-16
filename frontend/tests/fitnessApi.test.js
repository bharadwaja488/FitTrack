import test from 'node:test'
import assert from 'node:assert/strict'
import { getRecentWorkoutsWithFallback, normalizeFitnessHistoryResponse } from '../src/fitnessApi.js'

const record = (id, record_type = 'daily') => ({ record_id: id, record_type })

test('legacy fitness history arrays normalize and paginate without mutating the response', () => {
  const original = { data: [record(1), record(2), record(3), record(4), record(5)] }
  const normalized = normalizeFitnessHistoryResponse(original, { page: 2, per_page: 2 })
  assert.deepEqual(normalized.data.records, [record(3), record(4)])
  assert.deepEqual(normalized.data, {
    records: [record(3), record(4)], page: 2, per_page: 2, total: 5, total_pages: 3,
  })
  assert.equal(original.data.length, 5)
})

test('paginated fitness history preserves server metadata without paginating twice', () => {
  const original = { data: { records: [record(8)], page: 2, per_page: 10, total: 18, total_pages: 2, marker: 'server' } }
  const normalized = normalizeFitnessHistoryResponse(original, { page: 9, per_page: 1 })
  assert.deepEqual(normalized.data, { ...original.data, records: [record(8)] })
  assert.notEqual(normalized.data.records, original.data.records)
})

test('empty legacy history and malformed history responses are handled explicitly', () => {
  assert.deepEqual(normalizeFitnessHistoryResponse({ data: [] }).data, {
    records: [], page: 1, per_page: 50, total: 0, total_pages: 0,
  })
  for (const response of [{}, { data: null }, { data: [null] }, { data: { records: null } }]) {
    assert.throws(() => normalizeFitnessHistoryResponse(response), /response was invalid/)
  }
})

test('recent workouts use history only after a 404, filter latest four and forward date filters', async () => {
  let historyParams
  const allRecords = [
    record(10, 'daily'), record(9, 'workout'), record(8, 'cardio'), record(7, 'workout'),
    record(6, 'workout'), record(5, 'daily'), record(4, 'workout'), record(3, 'workout'),
  ]
  const response = await getRecentWorkoutsWithFallback(
    { start: '2026-01-01', end: '2026-01-31', page: 4, per_page: 25 },
    async () => { throw Object.assign(new Error('missing route'), { status: 404 }) },
    async params => { historyParams = params; return { data: allRecords } },
  )
  assert.deepEqual(historyParams, { start: '2026-01-01', end: '2026-01-31' })
  assert.deepEqual(response.data, [record(9, 'workout'), record(7, 'workout'), record(6, 'workout'), record(4, 'workout')])
})

test('recent workouts fallback gathers paginated history before selecting latest workouts', async () => {
  const requests = []
  const response = await getRecentWorkoutsWithFallback(
    { start: '2026-02-01', end: '2026-02-28' },
    async () => { throw Object.assign(new Error('missing route'), { status: 404 }) },
    async params => {
      requests.push(params)
      if (params.page === 2) return { data: { records: [record(2, 'workout')], page: 2, per_page: 2, total: 3, total_pages: 2 } }
      return { data: { records: [record(3), record(1, 'workout')], page: 1, per_page: 2, total: 3, total_pages: 2 } }
    },
  )
  assert.deepEqual(requests, [
    { start: '2026-02-01', end: '2026-02-28' },
    { start: '2026-02-01', end: '2026-02-28', page: 2, per_page: 2 },
  ])
  assert.deepEqual(response.data, [record(1, 'workout'), record(2, 'workout')])
})

test('recent workouts do not fall back on timeouts, authentication, authorization or server errors', async () => {
  for (const failure of [
    Object.assign(new Error('timeout'), { code: 'ECONNABORTED' }),
    Object.assign(new Error('unauthenticated'), { status: 401 }),
    Object.assign(new Error('forbidden'), { status: 403 }),
    Object.assign(new Error('server failure'), { status: 500 }),
  ]) {
    let historyCalls = 0
    await assert.rejects(
      getRecentWorkoutsWithFallback({}, async () => { throw failure }, async () => { historyCalls += 1 }),
      failure,
    )
    assert.equal(historyCalls, 0)
  }
})
