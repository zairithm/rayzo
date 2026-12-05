/**
 * The backend sends timestamps in UTC without a zone ("2026-12-05T08:16:42.123").
 * new Date() would read those as local time, so add the missing "Z" first.
 */
export function toDate(value) {
  if (value == null || value === '') return null
  if (value instanceof Date) return value
  if (typeof value === 'number') return new Date(value > 1e12 ? value : value * 1000)
  const s = String(value)
  const zoneless = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)
  const d = new Date(zoneless ? s + 'Z' : s)
  return Number.isNaN(d.getTime()) ? null : d
}
