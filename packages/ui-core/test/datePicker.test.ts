import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DATE_PICKER_LABELS,
  applyDateRangeInput,
  getDatePickerFieldValue,
  getDatePickerFinalFocus,
  getDatePickerFollowMonth,
  getDatePickerLabels,
  getDatePickerOpenMonth,
  getDatePickerPopupLabel,
  getDatePickerTriggerLabel,
  getDateRangePickerInputNames,
  getDateRangeInputs,
  isDatePickerFilled,
  isDatePickerOpenKey,
  isDatePickerValueEqual,
  orderDateRange,
  resolveDatePickerPick,
  resolveDatePickerPreset,
  resolveDateRangeInputs,
  syncDateRangeInputs,
} from '../src/datePicker'

const key = (overrides: Record<string, unknown> = {}) => ({
  key: 'ArrowDown',
  altKey: true,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  ...overrides,
})

describe('labels', () => {
  const labels = getDatePickerLabels(undefined)

  it('names the trigger for no value and for a value, in the locale', () => {
    expect(getDatePickerTriggerLabel('single', labels, 'en-US', null)).toBe('Choose date')
    expect(getDatePickerTriggerLabel('single', labels, 'en-US', '2026-11-07')).toBe(
      'Change date, Saturday, November 7, 2026',
    )
    expect(getDatePickerTriggerLabel('single', labels, 'de-DE', '2026-11-07')).toBe(
      'Change date, Samstag, 7. November 2026',
    )
  })

  it('names the trigger of a range for none, for a range, and ignores a broken range', () => {
    expect(getDatePickerTriggerLabel('range', labels, 'en-US', null)).toBe('Choose dates')
    expect(
      getDatePickerTriggerLabel('range', labels, 'en-US', {
        start: '2026-11-03',
        end: '2026-11-06',
      }),
    ).toBe('Change dates, Tuesday, November 3, 2026 to Friday, November 6, 2026')
    expect(
      getDatePickerTriggerLabel('range', labels, 'en-US', { start: 'x', end: '2026-11-06' } as any),
    ).toBe('Choose dates')
  })

  it('names the popup by kind', () => {
    expect(getDatePickerPopupLabel('single', labels)).toBe('Choose date')
    expect(getDatePickerPopupLabel('range', labels)).toBe('Choose dates')
  })

  it('applies overrides and ignores undefined ones', () => {
    expect(getDatePickerLabels({ close: 'Schließen', trigger: undefined }).trigger).toBe(
      DEFAULT_DATE_PICKER_LABELS.trigger,
    )
    expect(getDatePickerLabels({ close: 'Schließen' }).close).toBe('Schließen')
  })
})

describe('values', () => {
  it('compares dates and ranges', () => {
    expect(isDatePickerValueEqual('single', '2026-11-07', '2026-11-07')).toBe(true)
    expect(isDatePickerValueEqual('single', '2026-11-07', null)).toBe(false)
    expect(isDatePickerValueEqual('single', null, undefined)).toBe(true)
    const a = { start: '2026-11-03', end: '2026-11-06' } as const
    expect(isDatePickerValueEqual('range', a, { ...a })).toBe(true)
    expect(isDatePickerValueEqual('range', a, { start: '2026-11-03', end: '2026-11-07' })).toBe(
      false,
    )
  })

  it('knows when a value is filled and how it submits', () => {
    expect(isDatePickerFilled('single', null)).toBe(false)
    expect(isDatePickerFilled('single', '2026-11-07')).toBe(true)
    expect(isDatePickerFilled('range', { start: '2026-11-03', end: '2026-11-06' })).toBe(true)
    expect(getDatePickerFieldValue('range', { start: '2026-11-03', end: '2026-11-06' })).toBe(
      '2026-11-03/2026-11-06',
    )
    expect(getDatePickerFieldValue('single', null)).toBe('')
  })

  it('derives the names of the range inputs', () => {
    expect(getDateRangePickerInputNames('stay')).toEqual({ start: 'stay-start', end: 'stay-end' })
    expect(getDateRangePickerInputNames(undefined)).toEqual({ start: undefined, end: undefined })
  })
})

describe('resolveDatePickerPick', () => {
  it('commits a new date and closes with closeOnSelect', () => {
    expect(resolveDatePickerPick('single', null, '2026-11-12', true)).toEqual({
      value: '2026-11-12',
      changed: true,
      close: true,
    })
  })

  it('does not close without closeOnSelect', () => {
    expect(resolveDatePickerPick('single', null, '2026-11-12', false).close).toBe(false)
  })

  it('keeps the date when the selected day is pressed again, and still closes', () => {
    expect(resolveDatePickerPick('single', '2026-11-12', null, true)).toEqual({
      value: '2026-11-12',
      changed: false,
      close: true,
    })
  })

  it('commits a range and closes', () => {
    const range = { start: '2026-11-10', end: '2026-11-14' } as const
    expect(resolveDatePickerPick('range', null, range, true)).toEqual({
      value: range,
      changed: true,
      close: true,
    })
  })

  it('does not report a change for the same range', () => {
    const range = { start: '2026-11-10', end: '2026-11-14' } as const
    expect(resolveDatePickerPick('range', { ...range }, range, true).changed).toBe(false)
  })
})

describe('presets', () => {
  it('resolves a function against today', () => {
    expect(resolveDatePickerPreset((today) => today, '2026-11-07')).toBe('2026-11-07')
  })

  it('resolves a function to null while today is unknown', () => {
    expect(resolveDatePickerPreset((today) => today, null)).toBe(null)
  })

  it('returns a fixed value without needing today', () => {
    expect(resolveDatePickerPreset('2026-12-25', null)).toBe('2026-12-25')
    const range = { start: '2026-12-24', end: '2026-12-26' } as const
    expect(resolveDatePickerPreset(range, undefined)).toBe(range)
  })
})

describe('range inputs', () => {
  it('orders a range, or returns null for a broken end', () => {
    expect(orderDateRange('2026-11-14', '2026-11-10')).toEqual({
      start: '2026-11-10',
      end: '2026-11-14',
    })
    expect(orderDateRange('x', '2026-11-10')).toBe(null)
  })

  it('makes a value only from two complete, ordered inputs', () => {
    expect(resolveDateRangeInputs({ start: '2026-11-10', end: null })).toEqual({
      value: null,
      error: null,
    })
    expect(resolveDateRangeInputs({ start: '2026-11-10', end: '2026-11-10' }).value).toEqual({
      start: '2026-11-10',
      end: '2026-11-10',
    })
    expect(resolveDateRangeInputs({ start: '2026-11-14', end: '2026-11-10' })).toEqual({
      value: null,
      error: 'end-before-start',
    })
  })

  it('does not commit until both inputs exist, in either order', () => {
    const empty = getDateRangeInputs(null)
    const endFirst = applyDateRangeInput(empty, 'end', '2026-11-14', null)
    expect(endFirst.commit).toBe(null)
    const both = applyDateRangeInput(endFirst.inputs, 'start', '2026-11-10', null)
    expect(both.commit).toEqual({ value: { start: '2026-11-10', end: '2026-11-14' } })
    expect(both.error).toBe(null)
  })

  it('keeps an end typed before the start as an error and commits nothing', () => {
    const start = applyDateRangeInput(getDateRangeInputs(null), 'start', '2026-11-14', null)
    const end = applyDateRangeInput(start.inputs, 'end', '2026-11-10', null)
    expect(end.commit).toBe(null)
    expect(end.error).toBe('end-before-start')
    expect(end.inputs).toEqual({ start: '2026-11-14', end: '2026-11-10' })
  })

  it('commits null when a committed range loses an end or stops being ordered', () => {
    const current = { start: '2026-11-03', end: '2026-11-06' } as const
    const inputs = getDateRangeInputs(current)
    expect(applyDateRangeInput(inputs, 'start', null, current).commit).toEqual({ value: null })
    const moved = applyDateRangeInput(inputs, 'start', '2026-11-09', current)
    expect(moved.commit).toEqual({ value: null })
    expect(moved.error).toBe('end-before-start')
  })

  it('does not commit again while the value stays null', () => {
    const start = applyDateRangeInput(getDateRangeInputs(null), 'start', '2026-11-14', null)
    expect(applyDateRangeInput(start.inputs, 'start', '2026-11-15', null).commit).toBe(null)
  })

  it('keeps half-typed inputs when the value stays null, and replaces them when it changes', () => {
    const typed = { start: '2026-11-14', end: null } as const
    expect(syncDateRangeInputs(typed, null)).toBe(typed)
    expect(syncDateRangeInputs(typed, { start: '2026-12-01', end: '2026-12-02' })).toEqual({
      start: '2026-12-01',
      end: '2026-12-02',
    })
    const pair = getDateRangeInputs({ start: '2026-11-03', end: '2026-11-06' })
    expect(syncDateRangeInputs(pair, { start: '2026-11-03', end: '2026-11-06' })).toBe(pair)
    expect(syncDateRangeInputs(pair, null)).toEqual({ start: null, end: null })
  })
})

describe('month follow', () => {
  it('follows the month of a complete value', () => {
    expect(getDatePickerFollowMonth('2027-03-15', null)).toBe('2027-03')
    expect(getDatePickerFollowMonth('2027-03-15T10:00', null)).toBe('2027-03')
  })

  it('follows the month once the month and the year are typed', () => {
    expect(getDatePickerFollowMonth(null, { month: 3, year: 2027 })).toBe('2027-03')
  })

  it('waits for a four digit year and a real month', () => {
    expect(getDatePickerFollowMonth(null, { month: 3, year: 20 })).toBe(null)
    expect(getDatePickerFollowMonth(null, { month: 13, year: 2027 })).toBe(null)
    expect(getDatePickerFollowMonth(null, { month: null, year: 2027 })).toBe(null)
    expect(getDatePickerFollowMonth(null, null)).toBe(null)
  })

  it('opens on the value month, the start of a range, today, or nothing', () => {
    expect(getDatePickerOpenMonth('2026-12-03', '2026-11-07')).toBe('2026-12')
    expect(getDatePickerOpenMonth({ start: '2027-01-02', end: '2027-01-09' }, '2026-11-07')).toBe(
      '2027-01',
    )
    expect(getDatePickerOpenMonth(null, '2026-11-07')).toBe('2026-11')
    expect(getDatePickerOpenMonth(null, null)).toBe(null)
  })
})

describe('keys and focus', () => {
  it('opens on Alt+ArrowDown only', () => {
    expect(isDatePickerOpenKey(key())).toBe(true)
    expect(isDatePickerOpenKey(key({ altKey: false }))).toBe(false)
    expect(isDatePickerOpenKey(key({ key: 'ArrowUp' }))).toBe(false)
    expect(isDatePickerOpenKey(key({ ctrlKey: true }))).toBe(false)
    expect(isDatePickerOpenKey(key({ shiftKey: true }))).toBe(false)
  })

  it('returns focus to the segment it was opened from, else the trigger', () => {
    expect(getDatePickerFinalFocus('segment')).toBe('segment')
    expect(getDatePickerFinalFocus('trigger')).toBe('trigger')
    expect(getDatePickerFinalFocus('other')).toBe('trigger')
  })
})
