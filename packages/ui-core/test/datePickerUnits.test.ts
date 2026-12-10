import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DATE_PICKER_LABELS,
  getDatePickerFollowYear,
  getDatePickerLabels,
  getDatePickerOpenYear,
  getDatePickerPopupLabel,
  getDatePickerTriggerLabel,
  getDatePickerViewReset,
  isDatePickerValueEqual,
  orderDateRange,
  readDatePickerValue,
  resolveDatePickerPick,
  resolveDatePickerPreset,
} from '../src'

const gregorian = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('en-US', { ...options, calendar: 'gregory', timeZone: 'UTC' })
const monthText = (year: number, month: number) =>
  gregorian({ month: 'long', year: 'numeric' }).format(new Date(Date.UTC(year, month - 1, 1)))
const yearText = (year: number) =>
  gregorian({ year: 'numeric' }).format(new Date(Date.UTC(year, 0, 1)))

describe('datePicker units', () => {
  describe('labels', () => {
    it('gives a month picker its own defaults', () => {
      const labels = getDatePickerLabels(undefined, 'month')
      expect(labels.trigger).toBe('Choose month')
      expect(labels.rangeTrigger).toBe('Choose months')
      expect(labels.startInput).toBe('Start month')
      expect(labels.endBeforeStart).toBe('End month is before start month')
      expect(getDatePickerPopupLabel('range', labels)).toBe('Choose months')
    })

    it('gives a year picker its own defaults', () => {
      const labels = getDatePickerLabels(undefined, 'year')
      expect(labels.trigger).toBe('Choose year')
      expect(labels.popup).toBe('Choose year')
      expect(labels.endInput).toBe('End year')
      expect(labels.endBeforeStart).toBe('End year is before start year')
    })

    it('keeps the day defaults and applies overrides over a unit', () => {
      expect(getDatePickerLabels(undefined)).toEqual(DEFAULT_DATE_PICKER_LABELS)
      expect(getDatePickerLabels({ trigger: 'Pick', close: undefined }, 'month')).toMatchObject({
        trigger: 'Pick',
        close: 'Close',
      })
    })
  })

  describe('trigger label', () => {
    it('fills {month}, {year} and {date} with the value in words', () => {
      const month = getDatePickerLabels(undefined, 'month')
      expect(getDatePickerTriggerLabel('single', month, 'en-US', '2026-11', 'month')).toBe(
        `Change month, ${monthText(2026, 11)}`,
      )
      const override = { ...month, triggerWithValue: '{date} / {month} / {year}' }
      const text = monthText(2026, 11)
      expect(getDatePickerTriggerLabel('single', override, 'en-US', '2026-11', 'month')).toBe(
        `${text} / ${text} / ${text}`,
      )
      expect(
        getDatePickerTriggerLabel(
          'single',
          getDatePickerLabels(undefined, 'year'),
          'en-US',
          '2026',
          'year',
        ),
      ).toBe(`Change year, ${yearText(2026)}`)
    })

    it('names a range, and reads a value of another unit as none', () => {
      const labels = getDatePickerLabels(undefined, 'year')
      expect(
        getDatePickerTriggerLabel('range', labels, 'en-US', { start: '2020', end: '2024' }, 'year'),
      ).toBe(`Change years, ${yearText(2020)} to ${yearText(2024)}`)
      expect(getDatePickerTriggerLabel('single', labels, 'en-US', '2026-11', 'year')).toBe(
        'Choose year',
      )
    })
  })

  describe('open page', () => {
    it("opens a month picker on the value's year, a range's start, else today's", () => {
      expect(getDatePickerOpenYear('month', '2024-03', '2026-11-07')).toBe('2024')
      expect(
        getDatePickerOpenYear('month', { start: '2023-05', end: '2025-01' }, '2026-11-07'),
      ).toBe('2023')
      expect(getDatePickerOpenYear('month', null, '2026-11-07')).toBe('2026')
      expect(getDatePickerOpenYear('month', null, null)).toBe(null)
    })

    it('opens a year picker on the page that holds the value, kept inside max', () => {
      expect(getDatePickerOpenYear('year', '2013', '2026-11-07')).toBe('2010')
      expect(getDatePickerOpenYear('year', null, '2026-11-07')).toBe('2020')
      expect(getDatePickerOpenYear('year', null, '2026-11-07', { max: '2026' })).toBe('2015')
    })
  })

  describe('follow', () => {
    it('follows a month field’s year once it has four digits', () => {
      expect(getDatePickerFollowYear('month', null, { year: 2024 }, '2026')).toBe('2024')
      expect(getDatePickerFollowYear('month', null, { year: 202 }, '2026')).toBe(null)
      expect(getDatePickerFollowYear('month', '2025-04', null, '2026')).toBe('2025')
      expect(getDatePickerFollowYear('month', '2026-04', null, '2026')).toBe(null)
    })

    it('moves a year picker only to a page that holds the typed year', () => {
      expect(getDatePickerFollowYear('year', '2029', null, '2020')).toBe(null)
      expect(getDatePickerFollowYear('year', '2035', null, '2020')).toBe('2030')
    })
  })

  it('keeps the selected month pressed again and closes, as for days', () => {
    expect(resolveDatePickerPick('single', '2026-10', null, true)).toEqual({
      value: '2026-10',
      changed: false,
      close: true,
    })
    expect(getDatePickerViewReset('year', 'month')).toBe('month')
    expect(getDatePickerViewReset('month', 'month')).toBe(null)
  })

  describe('presets', () => {
    it("hands a function preset today in the picker's unit", () => {
      expect(resolveDatePickerPreset((today: string) => today, '2026-11-07', 'month')).toBe(
        '2026-11',
      )
      expect(resolveDatePickerPreset((today: string) => today, '2026-11-07', 'year')).toBe('2026')
      expect(resolveDatePickerPreset((today: string) => today, '2026-11-07')).toBe('2026-11-07')
    })

    it('resolves a function preset to null without today', () => {
      expect(resolveDatePickerPreset((today: string) => today, null, 'month')).toBe(null)
      expect(resolveDatePickerPreset('2026-02', null, 'month')).toBe('2026-02')
    })
  })

  describe('ranges and values', () => {
    it('orders a range of months or years and compares ranges by their ends', () => {
      expect(orderDateRange('2026-11', '2026-02', 'month')).toEqual({
        start: '2026-02',
        end: '2026-11',
      })
      expect(orderDateRange('0999', '2026', 'year')).toEqual({ start: '0999', end: '2026' })
      expect(orderDateRange('2026-11-07', '2026-12', 'month')).toBe(null)
      expect(
        isDatePickerValueEqual(
          'range',
          { start: '2020', end: '2024' },
          { start: '2020', end: '2024' },
        ),
      ).toBe(true)
    })

    it('reads a value from outside in the exact form of the unit', () => {
      expect(readDatePickerValue('single', 'month', '2026-11')).toEqual({
        value: '2026-11',
        valid: true,
      })
      expect(readDatePickerValue('single', 'month', '2026-11-07')).toEqual({
        value: null,
        valid: false,
      })
      expect(readDatePickerValue('single', 'year', 2026)).toEqual({ value: '2026', valid: false })
      expect(readDatePickerValue('range', 'year', { start: '2024', end: '26' })).toEqual({
        value: null,
        valid: false,
      })
    })
  })
})
