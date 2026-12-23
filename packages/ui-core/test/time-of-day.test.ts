import { describe, expect, it } from 'vitest'
import { formatTimeOfDay, parseTimeOfDay, toTimeOfDay } from '../src/time-of-day'

describe('time of day', () => {
  it('reads the minutes of a time, 24:00 being the end of the day', () => {
    expect(['00:00', '09:30', '23:59', '24:00'].map(parseTimeOfDay)).toEqual([0, 570, 1439, 1440])
    expect(['24:30', '25:00', '09:60', 'nine', '', undefined, 9].map(parseTimeOfDay)).toEqual(
      Array.from({ length: 7 }, () => null),
    )
  })

  it('writes the minutes back', () => {
    expect([0, 570, 1439, 1440].map(toTimeOfDay)).toEqual(['00:00', '09:30', '23:59', '24:00'])
  })

  it('formats in the hour cycle of the locale, without a time zone', () => {
    expect(formatTimeOfDay('en-US', '09:30').replace(/\u202f/g, ' ')).toBe('9:30 AM')
    expect(formatTimeOfDay('de-DE', 810)).toBe('13:30')
  })
})
