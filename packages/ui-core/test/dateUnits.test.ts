import { describe, expect, it, vi } from 'vitest'
import {
  MAX_YEAR,
  addYearsToYear,
  compareDates,
  formatMonthCell,
  formatMonthRange,
  formatYear,
  formatYearName,
  formatYearRange,
  getYearOf,
  getYearPageStart,
  isValidMonth,
  isValidYear,
  parseYear,
} from '../src/date'
import type { YearString } from '../src/date'

const y = (value: string) => value as YearString

describe('date units', () => {
  it('accepts exactly the canonical years', () => {
    for (const value of ['0001', '0999', '2026', '10000', '275759']) {
      expect(isValidYear(value)).toBe(true)
    }
    for (const value of ['999', '0000', '02026', '26', '275760', '2026-11', ' 2026', 2026, null]) {
      expect(isValidYear(value)).toBe(false)
    }
  })

  it('accepts exactly the canonical months', () => {
    for (const value of ['2026-11', '0999-01', '10000-12']) {
      expect(isValidMonth(value)).toBe(true)
    }
    for (const value of [
      '2026-11-07',
      '02026-11',
      '2026-1',
      '2026-13',
      '2026-00',
      '0000-01',
      '2026',
      202611,
    ]) {
      expect(isValidMonth(value)).toBe(false)
    }
  })

  it('formats a year as four or more digits', () => {
    expect(formatYear(1)).toBe('0001')
    expect(formatYear(999)).toBe('0999')
    expect(formatYear(2026)).toBe('2026')
    expect(formatYear(10000)).toBe('10000')
  })

  it('parses years of four or more digits from 1 to the largest year', () => {
    expect(parseYear('2026')).toBe(2026)
    expect(parseYear('0999')).toBe(999)
    expect(parseYear('02026')).toBe(2026)
    expect(parseYear(String(MAX_YEAR))).toBe(275759)
    expect(parseYear('275760')).toBeNull()
    expect(parseYear('0000')).toBeNull()
    expect(parseYear('999')).toBeNull()
    expect(parseYear('2026-11')).toBeNull()
    expect(parseYear(2026)).toBeNull()
  })

  it('reads the year of a date, a month and a year', () => {
    expect(getYearOf('2026-11-07')).toBe('2026')
    expect(getYearOf('0999-03')).toBe('0999')
    expect(getYearOf('10000')).toBe('10000')
    expect(getYearOf('2026-02-30')).toBeNull()
    expect(getYearOf('26')).toBeNull()
  })

  it('adds years and clamps them to 1 and 275759', () => {
    expect(addYearsToYear(y('2026'), 5)).toBe('2031')
    expect(addYearsToYear(y('2026'), -1027)).toBe('0999')
    expect(addYearsToYear(y('0005'), -10)).toBe('0001')
    expect(addYearsToYear(y('275750'), 20)).toBe('275759')
  })

  it('starts a page of 10 or more years at the decade', () => {
    expect(getYearPageStart(y('2026'), 12)).toBe('2020')
    expect(getYearPageStart(y('2020'), 10)).toBe('2020')
    expect(getYearPageStart(y('2029'), 20)).toBe('2020')
    expect(getYearPageStart(y('0005'), 12)).toBe('0001')
  })

  it('starts a page of fewer than 10 years at a multiple of its size', () => {
    expect(getYearPageStart(y('2026'), 9)).toBe('2025')
    expect(getYearPageStart(y('2026'), 4)).toBe('2024')
    expect(getYearPageStart(y('2026'), 1)).toBe('2026')
    expect(getYearPageStart(y('0002'), 6)).toBe('0001')
  })

  it('compares years as numbers', () => {
    expect(compareDates('0999', '2026')).toBeLessThan(0)
    expect(compareDates('2026', '0999')).toBeGreaterThan(0)
    expect(compareDates('10000', '2026')).toBeGreaterThan(0)
    expect(compareDates('2026', '10000')).toBeLessThan(0)
    expect(compareDates('2026', '2025')).toBeGreaterThan(0)
    expect(compareDates('2026', '2026')).toBe(0)
  })

  it('compares dates and months as before', () => {
    expect(compareDates('2026-11-07', '2026-11-08')).toBeLessThan(0)
    expect(compareDates('10000-01-01', '9999-12-31')).toBeGreaterThan(0)
    expect(compareDates('2026-11', '2026-10')).toBeGreaterThan(0)
    expect(compareDates('2026-11', '2026-11')).toBe(0)
  })

  it('names a month standalone, without its year', () => {
    expect(formatMonthCell('ru-RU', '2026-11', 'long')).toBe('ноябрь')
    expect(formatMonthCell('en-US', '2026-11', 'long')).toBe('November')
    expect(formatMonthCell('en-US', '2026-11', 'short')).toBe('Nov')
    expect(formatMonthCell('en-US', '2026-11', 'narrow')).toBe('N')
  })

  it('names a year as the locale writes it alone', () => {
    expect(formatYearName('en-US', y('2026'))).toBe('2026')
    expect(formatYearName('ja-JP', y('2026'))).toBe('2026年')
  })

  it('formats a page of years with formatRange', () => {
    const expected = new Intl.DateTimeFormat('ja-JP', {
      year: 'numeric',
      calendar: 'gregory',
      timeZone: 'UTC',
    })
      .formatRange(new Date(Date.UTC(2020, 0, 1)), new Date(Date.UTC(2031, 0, 1)))
      .replace(/[\u2009\u202f]/g, ' ')
    expect(formatYearRange('ja-JP', y('2020'), y('2031'))).toBe(expected)
    expect(formatYearRange('en-US', y('2026'), y('2026'))).toBe('2026')
  })

  it('joins the two years with an en dash without formatRange', () => {
    const prototype = Intl.DateTimeFormat.prototype
    const formatRange = prototype.formatRange
    Reflect.deleteProperty(prototype, 'formatRange')
    try {
      expect(formatYearRange('en-US', y('2020'), y('2031'))).toBe('2020 – 2031')
    } finally {
      prototype.formatRange = formatRange
    }
  })

  describe('range spaces', () => {
    it.each([
      { name: 'U+2009', space: '\u2009' },
      { name: 'U+202F', space: '\u202f' },
    ])('writes $name around the range dash as a plain space', ({ space }) => {
      const spy = vi
        .spyOn(Intl.DateTimeFormat.prototype, 'formatRange')
        .mockImplementation(function (this: Intl.DateTimeFormat, start, end) {
          return `${this.format(start as Date)}${space}–${space}${this.format(end as Date)}`
        })
      try {
        expect(formatYearRange('en-US', y('2015'), y('2026'))).toBe('2015 – 2026')
        expect(formatMonthRange('en-US', '2026-11', '2027-01')).toBe('November 2026 – January 2027')
      } finally {
        spy.mockRestore()
      }
    })

    it('gives the page of years and the months with plain spaces on this ICU', () => {
      expect(formatYearRange('en-US', y('2015'), y('2026'))).toBe('2015 – 2026')
      expect(formatMonthRange('en-US', '2026-11', '2027-01')).toBe('November 2026 – January 2027')
    })
  })
})
