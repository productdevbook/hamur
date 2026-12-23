import { describe, expect, it } from 'vitest'
import {
  balanceDuration,
  durationFromMilliseconds,
  durationToMilliseconds,
  formatDurationLong,
  getDurationSeparator,
} from '../src/duration'
import type { DurationLargestUnit } from '../src/duration'

describe('duration: the string and its milliseconds', () => {
  it.each([
    { text: 'PT1H30M', ms: 5400000 },
    { text: 'PT90M', ms: 5400000 },
    { text: 'P2DT3H', ms: 183600000 },
    { text: 'P1D', ms: 86400000 },
    { text: 'PT0S', ms: 0 },
    { text: 'P0D', ms: 0 },
    { text: 'PT0.25S', ms: 250 },
    { text: 'PT0.250S', ms: 250 },
    { text: 'PT1.5S', ms: 1500 },
    { text: 'PT0.007S', ms: 7 },
  ])('reads $text', ({ text, ms }) => {
    expect(durationToMilliseconds(text)).toBe(ms)
  })

  it.each([
    { text: 'P1M' },
    { text: 'P1Y' },
    { text: 'P1W' },
    { text: '-PT1H' },
    { text: 'PT-1H' },
    { text: '+PT1H' },
    { text: 'P' },
    { text: 'PT' },
    { text: 'P1DT' },
    { text: 'PT1.5H' },
    { text: 'PT0.1234S' },
    { text: 'PT30M1H' },
    { text: '1h 30m' },
    { text: 'pt1h' },
    { text: '01:30' },
    { text: '' },
    { text: 'PT99999999999999999H' },
    { text: null },
    { text: 5400000 },
  ])('rejects $text', ({ text }) => {
    expect(durationToMilliseconds(text)).toBe(null)
  })

  it.each<{ largestUnit: DurationLargestUnit; text: string }>([
    { largestUnit: 'days', text: 'P2DT1H1M1.05S' },
    { largestUnit: 'hours', text: 'PT49H1M1.05S' },
    { largestUnit: 'minutes', text: 'PT2941M1.05S' },
    { largestUnit: 'seconds', text: 'PT176461.05S' },
  ])('balances to $largestUnit and reads its own string back', ({ largestUnit, text }) => {
    expect(durationFromMilliseconds(176461050, largestUnit)).toBe(text)
    expect(durationToMilliseconds(text)).toBe(176461050)
  })

  it('writes hours on top by default, zero as PT0S, and rounds to a millisecond', () => {
    expect(durationFromMilliseconds(172800000)).toBe('PT48H')
    expect(durationFromMilliseconds(172800000, 'days')).toBe('P2D')
    expect(durationFromMilliseconds(0)).toBe('PT0S')
    expect(durationFromMilliseconds(0, 'days')).toBe('PT0S')
    expect(durationFromMilliseconds(999.6)).toBe('PT1S')
  })

  it.each([
    { ms: -1 },
    { ms: Number.NaN },
    { ms: Number.POSITIVE_INFINITY },
    { ms: Number.MAX_SAFE_INTEGER + 1 },
  ])('has no string for $ms', ({ ms }) => {
    expect(durationFromMilliseconds(ms)).toBe(null)
  })

  it('reads the longest string it writes back', () => {
    const text = durationFromMilliseconds(Number.MAX_SAFE_INTEGER)
    expect(durationToMilliseconds(text)).toBe(Number.MAX_SAFE_INTEGER)
  })
})

describe('duration: texts', () => {
  it('leaves the milliseconds out unless asked, and names a zero by its unit', () => {
    const units = balanceDuration(3600250, 'hours')
    expect(formatDurationLong(units, 'en-US')).toBe('1 hour')
    expect(formatDurationLong(units, 'en-US', { milliseconds: true })).toBe(
      '1 hour, 250 milliseconds',
    )
    const zero = balanceDuration(0, 'hours')
    expect(formatDurationLong(zero, 'en-US')).toBe('0 seconds')
    expect(formatDurationLong(zero, 'en-US', { zeroUnit: 'minutes' })).toBe('0 minutes')
  })

  it('takes the time separator of the locale, and the English one for a locale it cannot read', () => {
    expect(getDurationSeparator('en-US')).toBe(':')
    expect(getDurationSeparator('fi-FI')).toBe('.')
    expect(getDurationSeparator('not a locale')).toBe(':')
  })
})
