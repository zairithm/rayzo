import { describe, expect, it } from 'vitest'
import { toDate } from '../utils/dates'

describe('toDate', () => {
  it('reads zone-less server timestamps as UTC', () => {
    expect(toDate('2026-12-05T08:16:42.415').toISOString()).toBe('2026-12-05T08:16:42.415Z')
    expect(toDate('2026-12-05T08:16').toISOString()).toBe('2026-12-05T08:16:00.000Z')
  })
  it('keeps explicit zones and epoch values', () => {
    expect(toDate('2026-12-05T13:46:42+05:30').toISOString()).toBe('2026-12-05T08:16:42.000Z')
    expect(toDate(1796458602).toISOString()).toBe(new Date(1796458602000).toISOString())
  })
  it('returns null for junk', () => {
    expect(toDate('')).toBeNull()
    expect(toDate('not a date')).toBeNull()
  })
})
