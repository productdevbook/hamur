import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  MIN_DATE,
  addDays,
  addMonths,
  addMonthsToMonth,
  addYears,
  clampDate,
  compareDates,
  differenceInDays,
  differenceInMonths,
  endOfMonth,
  endOfWeek,
  formatDate,
  formatDayNumber,
  formatFullDate,
  formatMonth,
  formatMonthName,
  formatMonthRange,
  getDayOfWeek,
  getDaysInMonth,
  getMonthDates,
  getMonthOf,
  getWeekInfo,
  getWeekdayName,
  gregorian,
  isLeapYear,
  isLocaleRtl,
  isValidDate,
  parseDate,
  parseMonth,
  startOfMonth,
  startOfWeek,
} from '../src/date'
import type { DateString } from '../src/date'

const d = (value: string) => value as DateString
const normalize = (text: string) => text.replace(/\s+/g, ' ')

describe('date engine', () => {
  describe('leap years and month lengths', () => {
    it.each([
      { year: 1900, leap: false },
      { year: 2000, leap: true },
      { year: 2024, leap: true },
      { year: 2026, leap: false },
      { year: 2100, leap: false },
      { year: 2400, leap: true },
    ])('$year is a leap year: $leap', ({ year, leap }) => {
      expect(isLeapYear(year)).toBe(leap)
      expect(getDaysInMonth(year, 2)).toBe(leap ? 29 : 28)
      expect(gregorian.isLeapYear(year)).toBe(leap)
    })

    it('gives every month its length', () => {
      expect(Array.from({ length: 12 }, (_, index) => getDaysInMonth(2026, index + 1))).toEqual([
        31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31,
      ])
      expect(gregorian.monthsInYear(2026)).toBe(12)
    })

    it('round-trips epoch days', () => {
      expect(gregorian.toEpochDay({ year: 1970, month: 1, day: 1 })).toBe(0)
      expect(gregorian.toEpochDay({ year: 2000, month: 3, day: 1 })).toBe(11017)
      expect(gregorian.fromEpochDay(-1)).toEqual({ year: 1969, month: 12, day: 31 })
      const epoch = gregorian.toEpochDay({ year: 2028, month: 2, day: 29 })
      expect(gregorian.fromEpochDay(epoch)).toEqual({ year: 2028, month: 2, day: 29 })
    })
  })

  describe('parseDate', () => {
    it('parses a valid date', () => {
      expect(parseDate('2026-11-07')).toEqual({ year: 2026, month: 11, day: 7 })
      expect(parseDate('2024-02-29')).toEqual({ year: 2024, month: 2, day: 29 })
      expect(parseDate('0001-01-01')).toEqual({ year: 1, month: 1, day: 1 })
    })

    it('C-VAL-1: parses a year of more than four digits', () => {
      expect(parseDate('10000-01-01')).toEqual({ year: 10000, month: 1, day: 1 })
      expect(isValidDate('275760-09-13')).toBe(true)
    })

    it.each([
      { name: 'a day February does not have', value: '2026-02-30' },
      { name: 'Feb 29 in a common year', value: '2026-02-29' },
      { name: 'Feb 29 in 1900', value: '1900-02-29' },
      { name: 'month 13', value: '2026-13-01' },
      { name: 'month 0', value: '2026-00-10' },
      { name: 'day 0', value: '2026-01-00' },
      { name: 'one-digit month and day', value: '2026-1-1' },
      { name: 'a leading space', value: ' 2026-01-01' },
      { name: 'a trailing space', value: '2026-01-01 ' },
      { name: 'year 0', value: '0000-01-01' },
      { name: 'a three-digit year', value: '999-01-01' },
      { name: 'a negative year', value: '-2026-01-01' },
      { name: 'a date-time', value: '2026-01-01T00:00' },
      { name: 'slashes', value: '2026/01/01' },
      { name: 'an empty string', value: '' },
    ])('C-VAL-1: rejects $name', ({ value }) => {
      expect(parseDate(value)).toBe(null)
      expect(isValidDate(value)).toBe(false)
    })

    it.each([
      { name: 'a number', value: 20261107 },
      { name: 'null', value: null },
      { name: 'undefined', value: undefined },
      { name: 'a Date', value: new Date(Date.UTC(2026, 10, 7)) },
      { name: 'an object', value: { year: 2026, month: 11, day: 7 } },
    ])('rejects $name', ({ value }) => {
      expect(parseDate(value)).toBe(null)
    })
  })

  describe('parseMonth', () => {
    it('parses a month and drops the day of a full date', () => {
      expect(parseMonth('2026-11')).toEqual({ year: 2026, month: 11 })
      expect(parseMonth('2026-11-07')).toEqual({ year: 2026, month: 11 })
      expect(parseMonth('10000-03')).toEqual({ year: 10000, month: 3 })
    })

    it.each([
      { value: '2026-13' },
      { value: '2026-00' },
      { value: '2026-1' },
      { value: '0000-01' },
      { value: '2026-02-30' },
      { value: '2026-11-' },
      { value: 202611 },
    ])('rejects $value', ({ value }) => {
      expect(parseMonth(value)).toBe(null)
    })

    it('gives the month of a date or a month', () => {
      expect(getMonthOf('2026-11-07')).toBe('2026-11')
      expect(getMonthOf('2026-11')).toBe('2026-11')
      expect(getMonthOf('nope')).toBe(null)
    })
  })

  describe('formatDate and formatMonth', () => {
    it('pads the year to four digits and the month and day to two', () => {
      expect(formatDate({ year: 5, month: 1, day: 2 })).toBe('0005-01-02')
      expect(formatDate({ year: 10000, month: 12, day: 31 })).toBe('10000-12-31')
      expect(formatMonth({ year: 2026, month: 3 })).toBe('2026-03')
    })
  })

  describe('compareDates', () => {
    it('orders dates', () => {
      expect(compareDates('2026-11-07', '2026-11-08')).toBeLessThan(0)
      expect(compareDates('2026-12-01', '2026-11-30')).toBeGreaterThan(0)
      expect(compareDates('2026-11-07', '2026-11-07')).toBe(0)
    })

    it('C-VAL-1: compares the year as a number', () => {
      // As strings, '10000-01-01' sorts before '9999-12-31'.
      expect(compareDates('9999-12-31', '10000-01-01')).toBeLessThan(0)
      expect(compareDates('10000-01-01', '9999-12-31')).toBeGreaterThan(0)
      expect(compareDates('10000-01', '9999-12')).toBeGreaterThan(0)
    })
  })

  describe('addDays, addMonths, addYears', () => {
    it.each([
      { from: '2026-12-31', days: 1, to: '2027-01-01' },
      { from: '2026-03-01', days: -1, to: '2026-02-28' },
      { from: '2028-02-28', days: 1, to: '2028-02-29' },
      { from: '2026-11-07', days: 365, to: '2027-11-07' },
      { from: '9999-12-31', days: 1, to: '10000-01-01' },
    ])('adds $days days to $from', ({ from, days, to }) => {
      expect(addDays(d(from), days)).toBe(to)
    })

    it.each([
      { from: '2026-01-31', months: 1, to: '2026-02-28' },
      { from: '2028-01-31', months: 1, to: '2028-02-29' },
      { from: '2026-03-31', months: -1, to: '2026-02-28' },
      { from: '2026-05-31', months: 1, to: '2026-06-30' },
      { from: '2026-12-15', months: 1, to: '2027-01-15' },
      { from: '2026-01-15', months: -1, to: '2025-12-15' },
      { from: '2026-01-31', months: -13, to: '2024-12-31' },
      { from: '2026-05-31', months: -15, to: '2025-02-28' },
      { from: '2026-11-30', months: 27, to: '2029-02-28' },
      { from: '2026-11-07', months: 0, to: '2026-11-07' },
    ])('adds $months months to $from, clamping the day', ({ from, months, to }) => {
      expect(addMonths(d(from), months)).toBe(to)
    })

    it.each([
      { from: '2028-02-29', years: 1, to: '2029-02-28' },
      { from: '2028-02-29', years: -1, to: '2027-02-28' },
      { from: '2028-02-29', years: 4, to: '2032-02-29' },
      { from: '2000-02-29', years: 100, to: '2100-02-28' },
      { from: '2026-11-07', years: -26, to: '2000-11-07' },
    ])('adds $years years to $from, clamping Feb 29', ({ from, years, to }) => {
      expect(addYears(d(from), years)).toBe(to)
    })

    it('clamps at 0001-01-01', () => {
      expect(MIN_DATE).toBe('0001-01-01')
      expect(addDays(d('0001-01-01'), -1)).toBe('0001-01-01')
      expect(addMonths(d('0001-01-15'), -1)).toBe('0001-01-01')
      expect(addYears(d('0001-06-15'), -1)).toBe('0001-01-01')
      expect(addDays(d('0001-01-02'), -1)).toBe('0001-01-01')
    })

    it('returns an invalid date unchanged', () => {
      expect(addDays(d('2026-02-30'), 1)).toBe('2026-02-30')
      expect(addMonths(d('nope' as string), 1)).toBe('nope')
    })

    it('adds months to a month string', () => {
      expect(addMonthsToMonth('2026-11', 2)).toBe('2027-01')
      expect(addMonthsToMonth('2026-01', -1)).toBe('2025-12')
    })
  })

  describe('weeks', () => {
    it.each([
      { date: '1970-01-01', weekday: 4 },
      { date: '2000-01-01', weekday: 6 },
      { date: '2024-02-29', weekday: 4 },
      { date: '2026-11-01', weekday: 0 },
      { date: '2026-11-07', weekday: 6 },
      { date: '2026-11-30', weekday: 1 },
      { date: '0001-01-01', weekday: 1 },
      { date: '1900-03-01', weekday: 4 },
    ])('gives $date the weekday $weekday', ({ date, weekday }) => {
      expect(getDayOfWeek(d(date))).toBe(weekday)
    })

    it.each([
      { firstDayOfWeek: 0, start: '2026-11-08', end: '2026-11-14' },
      { firstDayOfWeek: 1, start: '2026-11-09', end: '2026-11-15' },
      { firstDayOfWeek: 2, start: '2026-11-10', end: '2026-11-16' },
      { firstDayOfWeek: 3, start: '2026-11-11', end: '2026-11-17' },
      { firstDayOfWeek: 4, start: '2026-11-05', end: '2026-11-11' },
      { firstDayOfWeek: 5, start: '2026-11-06', end: '2026-11-12' },
      { firstDayOfWeek: 6, start: '2026-11-07', end: '2026-11-13' },
    ])(
      'starts the week of Wednesday 2026-11-11 on $start with firstDayOfWeek $firstDayOfWeek',
      ({ firstDayOfWeek, start, end }) => {
        expect(startOfWeek(d('2026-11-11'), firstDayOfWeek)).toBe(start)
        expect(endOfWeek(d('2026-11-11'), firstDayOfWeek)).toBe(end)
      },
    )

    it('crosses a year boundary for a week', () => {
      expect(startOfWeek(d('2027-01-01'), 1)).toBe('2026-12-28')
      expect(endOfWeek(d('2026-12-31'), 0)).toBe('2027-01-02')
    })
  })

  describe('differences', () => {
    it('counts days, negative when the second is earlier', () => {
      expect(differenceInDays(d('2026-01-01'), d('2027-01-01'))).toBe(365)
      expect(differenceInDays(d('2028-01-01'), d('2029-01-01'))).toBe(366)
      expect(differenceInDays(d('2026-11-07'), d('2026-11-01'))).toBe(-6)
      expect(differenceInDays(d('2026-11-07'), d('2026-11-07'))).toBe(0)
    })

    it('counts whole months between months or dates', () => {
      expect(differenceInMonths('2026-11', '2027-02')).toBe(3)
      expect(differenceInMonths('2026-11-30', '2026-10-01')).toBe(-1)
      expect(differenceInMonths('2026-11', '2026-11-30')).toBe(0)
      expect(differenceInMonths('2026-11', 'nope')).toBe(0)
    })
  })

  describe('months', () => {
    it('gives the first and last day of a month', () => {
      expect(startOfMonth('2026-02-11')).toBe('2026-02-01')
      expect(endOfMonth('2026-02-11')).toBe('2026-02-28')
      expect(endOfMonth('2024-02')).toBe('2024-02-29')
      expect(endOfMonth('2026-12')).toBe('2026-12-31')
    })

    it('lists every date of a month', () => {
      const dates = getMonthDates('2026-02')
      expect(dates).toHaveLength(28)
      expect(dates[0]).toBe('2026-02-01')
      expect(dates[27]).toBe('2026-02-28')
      expect(getMonthDates('2024-02')).toHaveLength(29)
    })

    it('clamps a date to min and max', () => {
      expect(clampDate(d('2026-11-01'), '2026-11-05', '2026-11-20')).toBe('2026-11-05')
      expect(clampDate(d('2026-11-25'), '2026-11-05', '2026-11-20')).toBe('2026-11-20')
      expect(clampDate(d('2026-11-10'), '2026-11-05', '2026-11-20')).toBe('2026-11-10')
      expect(clampDate(d('10000-01-01'), null, '9999-12-31')).toBe('9999-12-31')
      expect(clampDate(d('2026-11-10'))).toBe('2026-11-10')
    })
  })

  describe('locale data', () => {
    afterEach(() => {
      vi.restoreAllMocks()
    })

    it.each([
      { locale: 'en-US', firstDay: 0, weekend: [6, 0] },
      { locale: 'de-DE', firstDay: 1, weekend: [6, 0] },
      { locale: 'fr-FR', firstDay: 1, weekend: [6, 0] },
      { locale: 'ja-JP', firstDay: 0, weekend: [6, 0] },
      { locale: 'ar-EG', firstDay: 6, weekend: [5, 6] },
      { locale: 'he-IL', firstDay: 0, weekend: [5, 6] },
    ])('gives the week of $locale', ({ locale, firstDay, weekend }) => {
      const info = getWeekInfo(locale)
      expect(info.firstDay).toBe(firstDay)
      expect(info.weekend.toSorted()).toEqual(weekend.toSorted())
    })

    it.each([
      { locale: 'ar-SA', firstDay: 0, weekend: [5, 6] },
      { locale: 'pt-BR', firstDay: 0, weekend: [6, 0] },
      { locale: 'nl-NL', firstDay: 1, weekend: [6, 0] },
      { locale: 'ar-AE', firstDay: 6, weekend: [6, 0] },
      { locale: 'fa-IR', firstDay: 6, weekend: [5] },
      { locale: 'ko', firstDay: 0, weekend: [6, 0] },
    ])(
      'falls back to the region table for $locale without Intl.Locale#getWeekInfo',
      ({ locale, firstDay, weekend }) => {
        const proto = Intl.Locale.prototype as any
        const original = proto.getWeekInfo
        // Engines with `getWeekInfo` also have the older `weekInfo` getter, which the code reads next.
        const weekInfo = Object.getOwnPropertyDescriptor(proto, 'weekInfo')
        proto.getWeekInfo = undefined
        if (weekInfo) {
          Object.defineProperty(proto, 'weekInfo', { configurable: true, get: () => undefined })
        }
        try {
          const info = getWeekInfo(locale)
          expect(info.firstDay).toBe(firstDay)
          expect(info.weekend).toEqual(weekend)
        } finally {
          proto.getWeekInfo = original
          if (weekInfo) {
            Object.defineProperty(proto, 'weekInfo', weekInfo)
          }
        }
      },
    )

    it('falls back to a Monday week for an invalid locale', () => {
      expect(getWeekInfo('not a locale!').firstDay).toBe(1)
    })

    it.each([
      { locale: 'ar-EG', rtl: true },
      { locale: 'he-IL', rtl: true },
      { locale: 'fa-IR', rtl: true },
      { locale: 'en-US', rtl: false },
      { locale: 'de-DE', rtl: false },
      { locale: 'ja-JP', rtl: false },
      { locale: 'not a locale!', rtl: false },
    ])('isLocaleRtl($locale) is $rtl', ({ locale, rtl }) => {
      expect(isLocaleRtl(locale)).toBe(rtl)
    })

    it('formats full dates, months and day numbers in en-US', () => {
      expect(formatFullDate('en-US', d('2026-11-07'))).toBe('Saturday, November 7, 2026')
      expect(formatMonthName('en-US', '2026-11')).toBe('November 2026')
      expect(formatDayNumber('en-US', 7)).toBe('7')
      expect(formatDayNumber('en-US', 31)).toBe('31')
    })

    it('formats full dates, months and day numbers in ar-EG', () => {
      expect(formatFullDate('ar-EG', d('2026-11-07'))).toBe('السبت، ٧ نوفمبر ٢٠٢٦')
      expect(formatMonthName('ar-EG', '2026-11')).toBe('نوفمبر ٢٠٢٦')
      expect(formatDayNumber('ar-EG', 7)).toBe('٧')
      expect(formatDayNumber('ar-EG', 31)).toBe('٣١')
    })

    it('formats a range of months', () => {
      expect(normalize(formatMonthRange('en-US', '2026-11', '2026-12'))).toBe(
        'November – December 2026',
      )
      expect(normalize(formatMonthRange('en-US', '2026-12', '2027-01'))).toBe(
        'December 2026 – January 2027',
      )
      expect(formatMonthRange('en-US', '2026-11', '2026-11')).toBe('November 2026')
    })

    it.each([
      { locale: 'en-US', weekday: 0, long: 'Sunday', short: 'Sun', narrow: 'S' },
      { locale: 'en-US', weekday: 6, long: 'Saturday', short: 'Sat', narrow: 'S' },
      { locale: 'de-DE', weekday: 1, long: 'Montag', short: 'Mo', narrow: 'M' },
      { locale: 'ar-EG', weekday: 6, long: 'السبت', short: 'السبت', narrow: 'س' },
    ])('names weekday $weekday in $locale', ({ locale, weekday, long, short, narrow }) => {
      expect(getWeekdayName(locale, weekday, 'long')).toBe(long)
      expect(getWeekdayName(locale, weekday, 'short')).toBe(short)
      expect(getWeekdayName(locale, weekday, 'narrow')).toBe(narrow)
      expect(getWeekdayName(locale, weekday + 7)).toBe(long)
    })

    it('formats years below 100 without mapping them to the 1900s', () => {
      expect(formatFullDate('en-US', d('0050-03-01'))).toBe('Tuesday, March 1, 50')
      expect(formatMonthName('en-US', '0050-03')).toBe('March 50')
    })

    it('returns an empty string for an invalid date or month', () => {
      expect(formatFullDate('en-US', d('2026-02-30'))).toBe('')
      expect(formatMonthName('en-US', '2026-13' as any)).toBe('')
    })

    it('falls back to en-US for an invalid locale', () => {
      expect(formatMonthName('not a locale!', '2026-11')).toBe('November 2026')
    })
  })
})
