import { describe, expect, it } from 'vitest'
import { readAi } from '../components/ReportParts'

describe('readAi', () => {
  it('reads the camelCase backend shape including the heatmap', () => {
    const ai = readAi({
      aiResult: {
        probabilities: { Pneumonia: 0.8 },
        maxConfidence: 0.8,
        confidenceScore: 0.7,
        priority: 'HIGH',
        visualAnalysis: { gradcam: 'AAA', heatmap: 'BBB', heatmapLabel: 'Pneumonia', lungSegmentation: 'CCC' },
      },
    })
    expect(ai.maxProbability).toBe(0.8)
    expect(ai.heatmap).toBe('data:image/png;base64,BBB')
    expect(ai.heatmapLabel).toBe('Pneumonia')
    expect(ai.images.map((i) => i.key)).toEqual(['gradcam', 'lungs'])
  })

  it('reads the snake_case AI-service shape', () => {
    const ai = readAi({ aiResult: { max_probability: 0.5, confidence_level: 'Low', visual_analysis: { rib_edges: 'X' } } })
    expect(ai.maxProbability).toBe(0.5)
    expect(ai.confidenceLevel).toBe('Low')
    expect(ai.images).toHaveLength(1)
  })
})
