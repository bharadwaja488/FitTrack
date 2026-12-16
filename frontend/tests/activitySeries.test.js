import test from 'node:test'
import assert from 'node:assert/strict'
import { activitySeries } from '../src/dashboardSections.js'

test('activity charts prefer the API cardio distance, including zero, and accept legacy distances', () => {
  const rows = [
    { record_date: '2026-12-01', cardio_distance_km: '6.25' },
    { record_date: '2026-12-02', cardio_distance_km: 0, distance: 4 },
    { record_date: '2026-12-03', distance: '1.5' },
  ]
  assert.deepEqual(activitySeries(rows, 'week').map(row => row.distance), [6.25, 0, 1.5])
})

test('a monthly chart distinguishes repeated weekdays and leaves missing measures unknown', () => {
  const rows = [
    { record_date: '2026-12-01', steps: 0 },
    { record_date: '2026-12-08', steps: 'unknown' },
    { record_date: '2026-11-31', steps: 900 },
  ]
  const chart = activitySeries(rows, 'month')
  assert.deepEqual(chart.map(row => row.steps), [0, null])
  assert.notEqual(chart[0].day, chart[1].day)
  assert.equal(chart[0].calories_burned, null)
})
