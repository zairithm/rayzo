import { describe, expect, it } from 'vitest'
import { explainReport, findingName } from '../utils/explain'

const ai = (probabilities, extra = {}) => ({ probabilities, priority: 'HIGH', confidenceLevel: 'High', ...extra })

describe('explainReport', () => {
  it('describes likely and possible findings in English, strongest first', () => {
    const e = explainReport(ai({ Pneumonia: 0.82, Effusion: 0.55, Atelectasis: 0.1, 'No Finding': 0.05 }), {}, 'en')
    expect(e.findings.map((f) => f.label)).toEqual(['Pneumonia', 'Effusion'])
    expect(e.findings[0].level).toBe('likely')
    expect(e.findings[1].level).toBe('possible')
    expect(e.lines[0]).toMatch(/^Likely signs of pneumonia/)
    expect(e.emergency).toMatch(/emergency/)
  })

  it('says nothing was found for a clear film and gives no emergency line', () => {
    const e = explainReport(ai({ Pneumonia: 0.05, Effusion: 0.02, Atelectasis: 0.03, 'No Finding': 0.95 }, { priority: 'LOW' }), {}, 'en')
    expect(e.findings).toHaveLength(0)
    expect(e.summary).toMatch(/did not find clear signs/)
    expect(e.emergency).toBeNull()
  })

  it('speaks Hindi', () => {
    const e = explainReport(ai({ Pneumonia: 0.9 }), { signed: true, signedByName: 'Mehta' }, 'hi')
    expect(e.title).toBe('इसका आपके लिए क्या मतलब है')
    expect(e.lines[0]).toContain('निमोनिया')
    expect(e.lines.some((l) => l.includes('डॉ. Mehta'))).toBe(true)
    expect(e.notDiagnosis).toContain('निदान')
  })

  it('warns about low confidence and unsigned reports', () => {
    const e = explainReport(ai({ Pneumonia: 0.4 }, { confidenceLevel: 'Low', priority: 'MEDIUM' }), { signed: false }, 'en')
    expect(e.findings[0].level).toBe('slight')
    expect(e.lines.join(' ')).toMatch(/not very sure/)
    expect(e.lines.join(' ')).toMatch(/not signed/)
  })

  it('names findings in both languages', () => {
    expect(findingName('Effusion', 'en')).toBe('Pleural effusion')
    expect(findingName('Effusion', 'hi')).toBe('प्लूरल इफ्यूज़न')
    expect(findingName('No Finding', 'hi')).toBe('कोई समस्या नहीं')
  })
})
