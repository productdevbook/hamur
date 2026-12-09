import { afterEach, describe, expect, it, vi } from 'vitest'
import * as core from '../src'

const {
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
} = core as Record<string, any>

const ported = typeof getWeekOfDate === 'function'

const ISO = { firstDay: 1, minimalDays: 4 }
const US = { firstDay: 0, minimalDays: 1 }
const SATURDAY = { firstDay: 6, minimalDays: 1 }
const PORTUGAL = { firstDay: 0, minimalDays: 4 }

const DAY = 86_400_000

const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`)
const fromTime = (time: number) => new Date(time).toISOString().slice(0, 10)
const plusDays = (date: string, days: number) => fromTime(toTime(date) + days * DAY)
const yearOf = (date: string) => new Date(toTime(date)).getUTCFullYear()

type Cell = [weekYear: number, week: number, start: string, end: string]

const BOUNDARY: { date: string; iso: Cell; us: Cell; saturday: Cell }[] = [
  {
    date: '2025-12-27',
    iso: [2025, 52, '2025-12-22', '2025-12-28'],
    us: [2025, 52, '2025-12-21', '2025-12-27'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2025-12-28',
    iso: [2025, 52, '2025-12-22', '2025-12-28'],
    us: [2026, 1, '2025-12-28', '2026-01-03'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2025-12-29',
    iso: [2026, 1, '2025-12-29', '2026-01-04'],
    us: [2026, 1, '2025-12-28', '2026-01-03'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2026-01-04',
    iso: [2026, 1, '2025-12-29', '2026-01-04'],
    us: [2026, 2, '2026-01-04', '2026-01-10'],
    saturday: [2026, 2, '2026-01-03', '2026-01-09'],
  },
  {
    date: '2026-11-08',
    iso: [2026, 45, '2026-11-02', '2026-11-08'],
    us: [2026, 46, '2026-11-08', '2026-11-14'],
    saturday: [2026, 46, '2026-11-07', '2026-11-13'],
  },
  {
    date: '2026-11-11',
    iso: [2026, 46, '2026-11-09', '2026-11-15'],
    us: [2026, 46, '2026-11-08', '2026-11-14'],
    saturday: [2026, 46, '2026-11-07', '2026-11-13'],
  },
  {
    date: '2026-12-26',
    iso: [2026, 52, '2026-12-21', '2026-12-27'],
    us: [2026, 52, '2026-12-20', '2026-12-26'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-27',
    iso: [2026, 52, '2026-12-21', '2026-12-27'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-28',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-31',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2027-01-01',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2027-01-02',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
  {
    date: '2027-01-03',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 2, '2027-01-03', '2027-01-09'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
  {
    date: '2027-01-04',
    iso: [2027, 1, '2027-01-04', '2027-01-10'],
    us: [2027, 2, '2027-01-03', '2027-01-09'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
]

const RULES = [
  { ruleName: 'ISO (1, 4)', key: 'iso', rule: ISO },
  { ruleName: 'US (0, 1)', key: 'us', rule: US },
  { ruleName: 'Saturday (6, 1)', key: 'saturday', rule: SATURDAY },
] as const

const BOUNDARY_CASES = BOUNDARY.flatMap((row) =>
  RULES.map(({ ruleName, key, rule }) => {
    const [weekYear, week, start, end] = row[key]
    return { date: row.date, ruleName, rule, expected: { start, end, weekYear, week } }
  }),
)

const ISO_LONG_YEARS = [2004, 2009, 2015, 2020, 2026, 2032, 2037]

function isoWeekByThursday(date: string) {
  const time = toTime(date)
  const weekday = (new Date(time).getUTCDay() + 6) % 7
  const thursday = time + (3 - weekday) * DAY
  const weekYear = new Date(thursday).getUTCFullYear()
  const firstThursday = Date.UTC(weekYear, 0, 1)
  const firstWeekday = (new Date(firstThursday).getUTCDay() + 6) % 7
  const firstThursdayTime = firstThursday + ((3 - firstWeekday + 7) % 7) * DAY
  return { weekYear, week: Math.round((thursday - firstThursdayTime) / (7 * DAY)) + 1 }
}

function eachDate(from: string, to: string, run: (date: string) => void) {
  for (let time = toTime(from); time <= toTime(to); time += DAY) {
    run(fromTime(time))
  }
}

describe.skipIf(!ported)('week arithmetic', () => {
  it('ISO_WEEK_RULE is Monday with four minimal days', () => {
    expect({ ...ISO_WEEK_RULE }).toEqual(ISO)
  })

  describe('getWeekOfDate and getWeekStart: the boundary table', () => {
    it.each(BOUNDARY_CASES)(
      '$date under $ruleName is week $expected.week of $expected.weekYear, $expected.start to $expected.end',
      ({ date, rule, expected }) => {
        expect(getWeekOfDate(date, rule)).toEqual(expected)
        expect(getWeekStart(date, rule)).toBe(expected.start)
      },
    )

    it.each([
      {
        date: '2025-12-28',
        expected: { start: '2025-12-28', end: '2026-01-03', weekYear: 2025, week: 53 },
      },
      {
        date: '2026-12-27',
        expected: { start: '2026-12-27', end: '2027-01-02', weekYear: 2026, week: 52 },
      },
    ])(
      '$date under Portugal (0, 4) is week $expected.week of $expected.weekYear',
      ({ date, expected }) => {
        expect(getWeekOfDate(date, PORTUGAL)).toEqual(expected)
      },
    )

    it('reads 2027-01-01 as ISO week-year 2026, not the calendar year', () => {
      expect(getWeekOfDate('2027-01-01', ISO).weekYear).toBe(2026)
      expect(yearOf('2027-01-01')).toBe(2027)
    })
  })

  describe('getWeeksInWeekYear', () => {
    it.each(ISO_LONG_YEARS.map((year) => ({ year })))(
      'ISO $year has 53 weeks and the years either side 52',
      ({ year }) => {
        expect(getWeeksInWeekYear(year, ISO)).toBe(53)
        expect(getWeeksInWeekYear(year - 1, ISO)).toBe(52)
        expect(getWeeksInWeekYear(year + 1, ISO)).toBe(52)
      },
    )

    it('has 53 ISO weeks from 2000 to 2040 in exactly 2004, 2009, 2015, 2020, 2026, 2032, 2037', () => {
      const long: number[] = []
      for (let year = 2000; year <= 2040; year += 1) {
        if (getWeeksInWeekYear(year, ISO) === 53) {
          long.push(year)
        }
      }
      expect(long).toEqual(ISO_LONG_YEARS)
    })

    it.each([
      { ruleName: 'ISO', rule: ISO, expected: [52, 53, 52] },
      { ruleName: 'US', rule: US, expected: [52, 52, 52] },
      { ruleName: 'Saturday', rule: SATURDAY, expected: [52, 52, 53] },
      { ruleName: 'Portugal', rule: PORTUGAL, expected: [53, 52, 52] },
    ])('counts the weeks of 2025, 2026 and 2027 under $ruleName', ({ rule, expected }) => {
      expect([2025, 2026, 2027].map((year) => getWeeksInWeekYear(year, rule))).toEqual(expected)
    })
  })

  describe('every rule', () => {
    const ALL_RULES = Array.from({ length: 7 }, (_, firstDay) =>
      Array.from({ length: 7 }, (__, index) => ({ firstDay, minimalDays: index + 1 })),
    ).flat()

    it.each(ALL_RULES.map((rule) => ({ ...rule, rule })))(
      '($firstDay, $minimalDays): week 1 holds at least $minimalDays days of its year and weeks count up by one',
      ({ rule, firstDay, minimalDays }) => {
        for (let year = 2019; year <= 2031; year += 1) {
          const jan1 = `${year}-01-01`
          const week = getWeekOfDate(jan1, rule)
          const daysInYear = Array.from({ length: 7 }, (_, offset) =>
            plusDays(week.start, offset),
          ).filter((date) => yearOf(date) === year).length
          expect(new Date(toTime(week.start)).getUTCDay()).toBe(firstDay)
          if (daysInYear >= minimalDays) {
            expect([week.weekYear, week.week]).toEqual([year, 1])
          } else {
            expect([week.weekYear, week.week]).toEqual([
              year - 1,
              getWeeksInWeekYear(year - 1, rule),
            ])
          }
        }
        let previous = getWeekOfDate('2019-06-01', rule)
        for (
          let start = plusDays(previous.start, 7);
          start < '2031-06-01';
          start = plusDays(start, 7)
        ) {
          const next = getWeekOfDate(start, rule)
          if (previous.week === getWeeksInWeekYear(previous.weekYear, rule)) {
            expect([next.weekYear, next.week]).toEqual([previous.weekYear + 1, 1])
          } else {
            expect([next.weekYear, next.week]).toEqual([previous.weekYear, previous.week + 1])
          }
          expect(next.end).toBe(plusDays(next.start, 6))
          previous = next
        }
      },
    )
  })

  describe('every date from 1970 to 2100', () => {
    it('matches the ISO 8601 Thursday rule', () => {
      const mismatches: string[] = []
      eachDate('1970-01-01', '2100-12-31', (date) => {
        const week = getWeekOfDate(date, ISO_WEEK_RULE)
        const expected = isoWeekByThursday(date)
        if (week.weekYear !== expected.weekYear || week.week !== expected.week) {
          mismatches.push(date)
        }
      })
      expect(mismatches).toEqual([])
    })

    it.skipIf(typeof (globalThis as any).Temporal === 'undefined')(
      "equals Temporal's yearOfWeek and weekOfYear",
      () => {
        const { Temporal } = globalThis as any
        const mismatches: string[] = []
        eachDate('1970-01-01', '2100-12-31', (date) => {
          const week = getWeekOfDate(date, ISO_WEEK_RULE)
          const plain = Temporal.PlainDate.from(date)
          if (week.weekYear !== plain.yearOfWeek || week.week !== plain.weekOfYear) {
            mismatches.push(date)
          }
        })
        expect(mismatches).toEqual([])
      },
    )

    it('round-trips each ISO week through formatWeekString and parseWeekString', () => {
      const mismatches: string[] = []
      eachDate('1970-01-01', '2100-12-31', (date) => {
        const week = getWeekOfDate(date, ISO_WEEK_RULE)
        const parsed = parseWeekString(formatWeekString(week))
        if (
          parsed == null ||
          parsed.start !== week.start ||
          parsed.end !== week.end ||
          parsed.weekYear !== week.weekYear ||
          parsed.week !== week.week
        ) {
          mismatches.push(date)
        }
      })
      expect(mismatches).toEqual([])
    })
  })

  describe('formatWeekString', () => {
    it.each([
      { weekYear: 999, week: 5, expected: '0999-W05' },
      { weekYear: 2026, week: 53, expected: '2026-W53' },
      { weekYear: 2026, week: 46, expected: '2026-W46' },
      { weekYear: 10000, week: 1, expected: '10000-W01' },
    ])('writes week $week of $weekYear as $expected', ({ weekYear, week, expected }) => {
      expect(formatWeekString({ start: '', end: '', weekYear, week })).toBe(expected)
    })
  })

  describe('parseWeekString', () => {
    it("reads '2026-W53' as 2026-12-28 to 2027-01-03 of week-year 2026", () => {
      expect(parseWeekString('2026-W53')).toEqual({
        start: '2026-12-28',
        end: '2027-01-03',
        weekYear: 2026,
        week: 53,
      })
    })

    it("reads '2026-W46' as the ISO week 2026-11-09 to 2026-11-15", () => {
      expect(parseWeekString('2026-W46')).toEqual({
        start: '2026-11-09',
        end: '2026-11-15',
        weekYear: 2026,
        week: 46,
      })
    })

    it.each([
      { value: '2025-W53', reason: 'week 53 of a 52-week year' },
      { value: '2026-W54', reason: 'week 54' },
      { value: '2026-W00', reason: 'week 0' },
      { value: '2026-W1', reason: 'a one-digit week' },
      { value: '2026-w46', reason: 'a lower-case w' },
      { value: '2026-W46x', reason: 'trailing text' },
      { value: ' 2026-W46', reason: 'leading space' },
      { value: '226-W46', reason: 'a three-digit year' },
      { value: '0000-W01', reason: 'year zero' },
      { value: '', reason: 'an empty string' },
    ])("rejects '$value' ($reason)", ({ value }) => {
      expect(parseWeekString(value)).toBe(null)
    })

    it("reads '0001-W01' as the week starting Monday 0001-01-01", () => {
      expect(parseWeekString('0001-W01')).toMatchObject({
        start: '0001-01-01',
        weekYear: 1,
        week: 1,
      })
    })

    it("parses the five-digit year '10000-W01'", () => {
      expect(parseWeekString('10000-W01')).toMatchObject({ weekYear: 10000, week: 1 })
    })
  })

  describe('getWeekRule', () => {
    afterEach(() => {
      vi.restoreAllMocks()
      vi.resetModules()
    })

    it.each([
      { locale: 'en-US', expected: US },
      { locale: 'en-GB', expected: ISO },
      { locale: 'de-DE', expected: ISO },
      { locale: 'pt-PT', expected: PORTUGAL },
      { locale: 'ar-EG', expected: SATURDAY },
      { locale: 'en-US-u-fw-mon', expected: { firstDay: 1, minimalDays: 1 } },
    ])('reads $locale as ($expected.firstDay, $expected.minimalDays)', ({ locale, expected }) => {
      expect({ ...getWeekRule(locale) }).toEqual(expected)
    })

    it('takes minimalDays from an engine whose getWeekInfo returns it', async () => {
      const prototype = Intl.Locale.prototype as any
      const native = prototype.getWeekInfo
      vi.spyOn(prototype, 'getWeekInfo').mockImplementation(function stubbed(this: Intl.Locale) {
        const info = native.call(this)
        return this.baseName === 'en-US' ? { ...info, minimalDays: 4 } : info
      })
      const fresh = (await import('../src')) as Record<string, any>
      expect({ ...fresh.getWeekRule('en-US') }).toEqual(PORTUGAL)
    })
  })
})
