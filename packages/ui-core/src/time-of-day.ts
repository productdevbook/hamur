import { parseDate } from './date'
import type { TimeString } from './dateField'

/**
 * Times of day as the components keep them: `HH:MM` wall-clock strings and minutes from midnight,
 * with `'24:00'` for the end of the day. No time zone and no local `Date` is read.
 */

/** The minutes of a day. */
export const DAY_MINUTES = 1440
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,3})?)?$/

const pad2 = (value: number) => String(value).padStart(2, '0')

/** The minutes of an `HH:MM` time; `'24:00'` is 1440. `null` for anything else. */
export function parseTimeOfDay(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = TIME_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours === 24 && minutes === 0) {
    return DAY_MINUTES
  }
  if (hours > 23 || minutes > 59) {
    return null
  }
  return hours * 60 + minutes
}

/** `HH:MM` of minutes of the day; 1440 is `'24:00'`. */
export function toTimeOfDay(minutes: number): TimeString {
  const clamped = Math.max(0, Math.min(DAY_MINUTES, Math.round(minutes)))
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}` as TimeString
}

const formatters = new Map<string, Intl.DateTimeFormat>()

/** The locale's formatter in UTC, so a wall-clock value never shifts. */
export function getWallClockFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
    }
    formatters.set(key, formatter)
  }
  return formatter
}

/** The instant whose UTC fields are `date` and `minutes`, for `getWallClockFormatter`. */
export function toWallClock(date: string, minutes = 0) {
  const parsed = parseDate(date.slice(0, 10))
  const value = new Date(0)
  if (parsed) {
    value.setUTCFullYear(parsed.year, parsed.month - 1, parsed.day)
  }
  value.setUTCHours(0, minutes, 0, 0)
  return value
}

const TIME_OPTIONS: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }

/** A time of day in the locale's hour cycle: `9:30 AM`. */
export function formatTimeOfDay(locale: string, time: string | number): string {
  const minutes = typeof time === 'number' ? time : parseTimeOfDay(time)
  if (minutes === null) {
    return ''
  }
  return getWallClockFormatter(locale, TIME_OPTIONS).format(
    toWallClock('2000-01-01', minutes % DAY_MINUTES),
  )
}
