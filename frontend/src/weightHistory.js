// Match the API's newest-first ordering, including multiple entries on one date.
// Only use the record returned by a successful write, with its stored precision.
export function applyConfirmedWeight(records, saved) {
  const next = records.filter(record => record.record_id !== saved.record_id)
  next.push(saved)
  return next.sort((a, b) =>
    b.recorded_at.localeCompare(a.recorded_at) || b.record_id - a.record_id
  )
}
