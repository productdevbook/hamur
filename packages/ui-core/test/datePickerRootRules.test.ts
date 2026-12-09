import { describe, expect, it } from 'vitest'
import {
  getDatePickerCalendarProps,
  getDatePickerFieldToday,
  getDatePickerFollowPage,
  getDatePickerInitialPage,
  getDatePickerOpenPage,
  getDatePickerViewReset,
  resolveDatePickerValueProp,
} from '../src'

const source = (unit: 'day' | 'month' | 'year') => ({
  unit,
  isDateUnavailable: 'unavailable',
  isDateDisabled: 'disabled',
  firstDayOfWeek: 1,
  visibleMonth: '2026-11',
  setVisibleMonth: 'setVisibleMonth',
  visibleMonths: 2,
  fixedWeeks: true,
  visibleYear: '2026',
  setVisibleYear: 'setVisibleYear',
  visibleYears: 1,
  view: 'day',
  setView: 'setView',
  views: ['day', 'month'],
  columns: 4,
  yearsPerPage: 12,
})

describe('date picker root rules', () => {
  describe('resolveDatePickerValueProp', () => {
    it('passes a date picker value through', () => {
      expect(resolveDatePickerValueProp('single', 'day', '2026-11-07')).toEqual({
        value: '2026-11-07',
        valid: true,
      })
    })

    it('keeps a missing value missing', () => {
      expect(resolveDatePickerValueProp('single', 'month', undefined)).toEqual({
        value: undefined,
        valid: true,
      })
    })

    it('reads a month picker value in its unit', () => {
      expect(resolveDatePickerValueProp('single', 'month', '2026-11-07')).toEqual({
        value: null,
        valid: false,
      })
      expect(resolveDatePickerValueProp('single', 'year', 2026)).toEqual({
        value: '2026',
        valid: false,
      })
    })
  })

  describe('getDatePickerInitialPage', () => {
    it('opens a date picker on the month of its value', () => {
      expect(
        getDatePickerInitialPage({ unit: 'day', value: '2026-11-07', today: '2025-01-01' }),
      ).toEqual({ visibleMonth: '2026-11', visibleYear: null })
    })

    it('prefers defaultVisibleYear on a month picker', () => {
      expect(
        getDatePickerInitialPage({
          unit: 'month',
          value: '2026-11',
          today: undefined,
          defaultVisibleYear: '2030',
        }),
      ).toEqual({ visibleMonth: null, visibleYear: '2030' })
    })

    it('opens a year picker on the page of today when it has no value', () => {
      expect(
        getDatePickerInitialPage({
          unit: 'year',
          value: null,
          today: '2026-11-07',
          max: '2026',
          yearsPerPage: 12,
        }).visibleYear,
      ).toBe('2015')
    })
  })

  describe('getDatePickerOpenPage', () => {
    it('moves a date picker to the month of its value', () => {
      expect(
        getDatePickerOpenPage({
          unit: 'day',
          value: '2026-11-07',
          today: null,
          visibleMonth: '2026-01',
        }),
      ).toEqual({ visibleMonth: '2026-11' })
    })

    it('keeps the page that is shown', () => {
      expect(
        getDatePickerOpenPage({
          unit: 'month',
          value: '2026-11',
          today: null,
          visibleYear: '2026',
        }),
      ).toBe(null)
    })
  })

  describe('getDatePickerFollowPage', () => {
    it('follows a committed date to its month', () => {
      expect(
        getDatePickerFollowPage({
          unit: 'day',
          from: 'value',
          value: { start: '2027-03-01', end: '2027-03-04' },
          visibleMonth: '2026-11',
        }),
      ).toEqual({ visibleMonth: '2027-03' })
    })

    it('follows the typed year and month of a date picker', () => {
      expect(
        getDatePickerFollowPage({
          unit: 'day',
          from: 'parts',
          parts: { year: 2027, month: 2 },
          visibleMonth: '2026-11',
        }),
      ).toEqual({ visibleMonth: '2027-02' })
    })

    it('does not follow a range input of a date picker', () => {
      expect(
        getDatePickerFollowPage({
          unit: 'day',
          from: 'input',
          value: '2027-03-01',
          visibleMonth: '2026-11',
        }),
      ).toBe(null)
    })

    it('follows a range input of a month picker to its year', () => {
      expect(
        getDatePickerFollowPage({
          unit: 'month',
          from: 'input',
          value: '2028-03',
          visibleYear: '2026',
        }),
      ).toEqual({ visibleYear: '2028' })
    })

    it('keeps a year page that holds the typed year', () => {
      expect(
        getDatePickerFollowPage({
          unit: 'year',
          from: 'parts',
          parts: { year: 2030 },
          visibleYear: '2024',
          yearsPerPage: 12,
        }),
      ).toBe(null)
    })
  })

  describe('getDatePickerViewReset', () => {
    it('returns a month picker to its default view', () => {
      expect(getDatePickerViewReset('year', 'month', 'month')).toBe('month')
    })

    it('never resets a year picker', () => {
      expect(getDatePickerViewReset('month', 'year', 'year')).toBe(null)
    })
  })

  it('gives the field today as a date', () => {
    expect(getDatePickerFieldToday('day', '2026-11-07')).toBe('2026-11-07')
    expect(getDatePickerFieldToday('month', '2026-11')).toBe('2026-11-01')
    expect(getDatePickerFieldToday('year', null)).toBe(undefined)
  })

  describe('getDatePickerCalendarProps', () => {
    it('forwards the day props and the views of a date picker', () => {
      expect(getDatePickerCalendarProps(source('day'))).toEqual({
        isDateUnavailable: 'unavailable',
        isDateDisabled: 'disabled',
        firstDayOfWeek: 1,
        visibleMonth: '2026-11',
        onVisibleMonthChange: 'setVisibleMonth',
        visibleMonths: 2,
        fixedWeeks: true,
        view: 'day',
        onViewChange: 'setView',
        views: ['day', 'month'],
        columns: 4,
        yearsPerPage: 12,
      })
    })

    it('forwards the year page, the month predicates and the views of a month picker', () => {
      expect(getDatePickerCalendarProps(source('month'))).toEqual({
        visibleYear: '2026',
        onVisibleYearChange: 'setVisibleYear',
        visibleYears: 1,
        isMonthUnavailable: 'unavailable',
        isMonthDisabled: 'disabled',
        view: 'day',
        onViewChange: 'setView',
        views: ['day', 'month'],
        columns: 4,
        yearsPerPage: 12,
      })
    })

    it('forwards no views to a year picker', () => {
      expect(getDatePickerCalendarProps(source('year'))).toEqual({
        visibleYear: '2026',
        onVisibleYearChange: 'setVisibleYear',
        visibleYears: 1,
        isYearUnavailable: 'unavailable',
        isYearDisabled: 'disabled',
        columns: 4,
        yearsPerPage: 12,
      })
    })
  })
})
