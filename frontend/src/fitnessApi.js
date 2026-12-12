function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function isRecordArray(value) {
  return Array.isArray(value) && value.every(isObject)
}

function positiveInteger(value, fallback) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}

export function normalizeFitnessHistoryResponse(response, params = {}) {
  const data = response?.data
  if (isRecordArray(data)) {
    const page = positiveInteger(params.page, 1)
    const perPage = positiveInteger(params.per_page, 50)
    const total = data.length
    const totalPages = Math.ceil(total / perPage)
    return {
      ...response,
      data: {
        records: data.slice((page - 1) * perPage, page * perPage),
        page,
        per_page: perPage,
        total,
        total_pages: totalPages,
      },
    }
  }

  if (isObject(data) && isRecordArray(data.records)
      && Number.isInteger(data.page) && data.page >= 1
      && Number.isInteger(data.per_page) && data.per_page >= 1
      && Number.isInteger(data.total) && data.total >= 0
      && Number.isInteger(data.total_pages) && data.total_pages >= 0) {
    return { ...response, data: { ...data, records: [...data.records] } }
  }

  throw new Error('Activity history response was invalid.')
}

function historyRecords(response) {
  const data = response?.data
  if (isRecordArray(data)) return { records: [...data], pagination: null }
  if (!isObject(data) || !isRecordArray(data.records)) {
    throw new Error('Activity history response was invalid.')
  }
  if (!Number.isInteger(data.total_pages) || data.total_pages < 0
      || !Number.isInteger(data.per_page) || data.per_page < 1) {
    throw new Error('Activity history pagination metadata was invalid.')
  }
  return { records: [...data.records], pagination: data }
}

export async function getRecentWorkoutsWithFallback(params, recentRequest, historyRequest) {
  try {
    const response = await recentRequest(params)
    if (!Array.isArray(response?.data)) throw new Error('Recent workouts response was unavailable.')
    return response
  } catch (error) {
    if (error?.status !== 404) throw error
  }

  const dateParams = {}
  if (params?.start != null) dateParams.start = params.start
  if (params?.end != null) dateParams.end = params.end
  const response = await historyRequest(dateParams)
  const firstPage = historyRecords(response)
  const allRecords = firstPage.records
  if (firstPage.pagination) {
    for (let page = 2; page <= firstPage.pagination.total_pages; page += 1) {
      const nextPage = await historyRequest({
        ...dateParams,
        page,
        per_page: firstPage.pagination.per_page,
      })
      allRecords.push(...historyRecords(nextPage).records)
    }
  }
  return {
    ...response,
    data: allRecords.filter(record => record?.record_type === 'workout').slice(0, 4),
  }
}
