import { describe, expect, it } from 'vitest'
import { errorMessage, sortQueue, triageRank } from '../services/api'

describe('triage queue ordering', () => {
  const p = (id, priority, triageScore) => ({ id, report: priority ? { priority, triageScore } : null })

  it('puts critical first, patients without an X-ray last, and breaks ties by score', () => {
    const sorted = sortQueue([p('none'), p('low', 'LOW', 0.1), p('high-a', 'HIGH', 0.62), p('crit', 'CRITICAL', 0.9), p('high-b', 'HIGH', 0.7)])
    expect(sorted.map((x) => x.id)).toEqual(['crit', 'high-b', 'high-a', 'low', 'none'])
  })

  it('ranks unknown priorities between known ones and "no report"', () => {
    expect(triageRank(p('x', 'WEIRD', 0))).toBe(5)
    expect(triageRank(p('y'))).toBe(9)
  })
})

describe('errorMessage', () => {
  it('prefers the backend message', () => {
    expect(errorMessage({ response: { status: 400, data: { message: 'Password must be at least 8 characters' } } }))
      .toBe('Password must be at least 8 characters')
  })
  it('explains rate limits and unreachable servers', () => {
    expect(errorMessage({ response: { status: 429, data: {} } })).toMatch(/Too many/)
    expect(errorMessage({})).toMatch(/waking up/)
  })
})
