import { describe, expect, it } from 'vitest'
import {
  INERT_CALENDAR_CELL_PART_STATE,
  getCalendarDefaultView,
  getCalendarHighlightedValue,
  getCalendarInitialPage,
  getCalendarPeriodText,
  getCalendarValidationValue,
  isCalendarValueWithoutHandler,
} from '../src'

describe('calendar root rules', () => {
  describe('getCalendarInitialPage', () => {
    it('starts a day calendar on the month of its value and leaves the year', () => {
      expect(getCalendarInitialPage({ unit: 'day', mode: 'single', value: '2026-11-07' })).toEqual({
        visibleMonth: '2026-11',
        visibleYear: null,
      })
    })

    it('prefers defaultVisibleMonth on a day calendar', () => {
      expect(
        getCalendarInitialPage({
          unit: 'day',
          mode: 'single',
          value: '2026-11-07',
          defaultVisibleMonth: '2025-02',
        }).visibleMonth,
      ).toBe('2025-02')
    })

    it('starts a month calendar on the year of its value and leaves the month', () => {
      expect(getCalendarInitialPage({ unit: 'month', mode: 'single', value: '2026-11' })).toEqual({
        visibleMonth: null,
        visibleYear: '2026',
      })
    })

    it('starts a year calendar on the page that holds its value, within the bounds', () => {
      expect(
        getCalendarInitialPage({
          unit: 'year',
          mode: 'single',
          value: '2026',
          min: '2026',
          yearsPerPage: 12,
        }).visibleYear,
      ).toBe('2026')
    })

    it('reads defaultVisibleYear as a year', () => {
      expect(
        getCalendarInitialPage({
          unit: 'month',
          mode: 'single',
          value: null,
          defaultVisibleYear: '2030',
        }).visibleYear,
      ).toBe('2030')
    })
  })

  it('defaults the view to the unit', () => {
    expect(getCalendarDefaultView('month', undefined)).toBe('month')
    expect(getCalendarDefaultView('day', 'year')).toBe('year')
  })

  describe('isCalendarValueWithoutHandler', () => {
    it('flags a controlled month value without a handler', () => {
      expect(
        isCalendarValueWithoutHandler({
          unit: 'month',
          controlled: true,
          hasHandler: false,
          readOnly: false,
        }),
      ).toBe(true)
    })

    it.each([
      {
        name: 'a day root',
        unit: 'day' as const,
        controlled: true,
        hasHandler: false,
        readOnly: false,
      },
      {
        name: 'a handler',
        unit: 'year' as const,
        controlled: true,
        hasHandler: true,
        readOnly: false,
      },
      {
        name: 'read only',
        unit: 'year' as const,
        controlled: true,
        hasHandler: false,
        readOnly: true,
      },
      {
        name: 'uncontrolled',
        unit: 'month' as const,
        controlled: false,
        hasHandler: false,
        readOnly: false,
      },
    ])('does not flag $name', ({ unit, controlled, hasHandler, readOnly }) => {
      expect(isCalendarValueWithoutHandler({ unit, controlled, hasHandler, readOnly })).toBe(false)
    })
  })

  it('highlights the date, else the month, else the year', () => {
    expect(
      getCalendarHighlightedValue({ highlightedMonth: '2026-11', highlightedYear: '2026' }),
    ).toBe('2026-11')
    expect(getCalendarHighlightedValue({ highlightedYear: '2026' })).toBe('2026')
    expect(getCalendarHighlightedValue({ highlightedDate: null, highlightedYear: '2026' })).toBe(
      '2026',
    )
  })

  describe('getCalendarValidationValue', () => {
    it('validates the form value of a month range', () => {
      const range = { start: '2026-01', end: '2026-03' }
      expect(getCalendarValidationValue('range', 'month', range, '2026-01/2026-03')).toBe(
        '2026-01/2026-03',
      )
      expect(getCalendarValidationValue('range', 'year', null, '')).toBe(null)
    })

    it('validates the value of a day range and of a single month', () => {
      const range = { start: '2026-01-01', end: '2026-01-03' }
      expect(getCalendarValidationValue('range', 'day', range, '2026-01-01/2026-01-03')).toBe(range)
      expect(getCalendarValidationValue('single', 'month', '2026-11', '2026-11')).toBe('2026-11')
    })
  })

  it('gives the text of a month and a year', () => {
    expect(getCalendarPeriodText('en-US', 'month', '2026-11')).toBe(
      new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(
        new Date(Date.UTC(2026, 10, 1)),
      ),
    )
    expect(getCalendarPeriodText('en-US', 'year', '2026')).toBe(
      new Intl.NumberFormat('en-US', { useGrouping: false }).format(2026),
    )
  })

  it('keeps every key of an inert cell off', () => {
    expect(Object.values(INERT_CALENDAR_CELL_PART_STATE).every((value) => value === false)).toBe(
      true,
    )
  })
})
