import { describe, expect, it } from 'vitest'
import {
  formatHeatNumber,
  getDefaultHeatLevel,
  getHeatLegend,
  getHeatLevel,
  getHeatLevelCount,
} from '../src/heat-level'

describe('heat levels', () => {
  it('reads the number of levels as an integer of at least 2', () => {
    expect([undefined, 4.9, 1, Number.NaN].map(getHeatLevelCount)).toEqual([5, 4, 2, 2])
  })

  it('keeps 0 at level 0 and the largest value at the top', () => {
    expect([0, 1, 5, 9, 10, 20].map((value) => getDefaultHeatLevel(value, 10, 5))).toEqual([
      0, 1, 3, 4, 4, 4,
    ])
    expect(getDefaultHeatLevel(3, 0, 5)).toBe(0)
  })

  it('clamps and rounds what getLevel returns, and tells that it clamped', () => {
    expect(getHeatLevel(3, 10, 5, () => 9)).toEqual({ level: 4, clamped: true })
    expect(getHeatLevel(3, 10, 5, () => 1.6)).toEqual({ level: 2, clamped: false })
    expect(getHeatLevel(3, 10, 5, () => Number.NaN)).toEqual({ level: 0, clamped: true })
    expect(getHeatLevel(3, 10, 5, (value, { max, levels }) => value + max - levels - 5).level).toBe(
      3,
    )
  })

  it('gives bounds that hold for every integer up to the largest value', () => {
    for (const max of [1, 2, 3, 7, 10, 23]) {
      const legend = getHeatLegend({ levels: 5, max, integer: true })
      for (let value = 1; value <= max; value += 1) {
        const entry = legend[getDefaultHeatLevel(value, max, 5)]
        expect(entry.min).toBeLessThanOrEqual(value)
        expect(entry.max).toBeGreaterThanOrEqual(value)
      }
    }
  })

  it('marks a level no integer reaches as empty', () => {
    expect(getHeatLegend({ levels: 5, max: 2, integer: true })).toEqual([
      { level: 0, min: null, max: 0 },
      { level: 1, min: null, max: null, empty: true },
      { level: 2, min: null, max: null, empty: true },
      { level: 3, min: 1, max: 1 },
      { level: 4, min: 2, max: 2 },
    ])
    expect(getHeatLegend({ levels: 5, max: 2, integer: false })[1]).toEqual({
      level: 1,
      min: 0,
      max: 0.5,
    })
  })

  it('has no bounds for a mapping it does not know', () => {
    const [none, one] = getHeatLegend({ levels: 3, max: 9, integer: true, getLevel: () => 1 })
    expect(none).toEqual({ level: 0, min: null, max: 0 })
    expect(one).toEqual({ level: 1, min: null, max: null })
  })

  it('falls back to English for a locale that is not one', () => {
    expect(formatHeatNumber('de-DE', 1234.5)).toBe('1.234,5')
    expect(formatHeatNumber('not a locale', 1234.5)).toBe('1,234.5')
  })
})
