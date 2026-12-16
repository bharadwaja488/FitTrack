import test from 'node:test'
import assert from 'node:assert/strict'
import { applyConfirmedWeight } from '../src/weightHistory.js'

const existing = { record_id: 3, recorded_at: '2026-12-16 00:00:00', weight_kg: 60 }
const recent = { ...existing, record_id: 5, weight_kg: 60.13 }

test('a confirmed weigh-in uses stored precision and breaks date ties by newest ID', () => {
  const records = Object.freeze([existing])
  assert.deepEqual(applyConfirmedWeight(records, recent), [recent, existing])
})

test('a backdated correction moves the entry instead of duplicating it', () => {
  const older = { ...recent, recorded_at: '2026-12-14 00:00:00', weight_kg: 59.99 }
  assert.deepEqual(applyConfirmedWeight([recent, existing], older), [existing, older])
})
