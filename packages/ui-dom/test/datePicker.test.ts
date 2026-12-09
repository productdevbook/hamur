// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { getDatePickerLabels } from '@hamur/ui-core'
import {
  DEFAULT_DATE_PICKER_ORIGIN,
  checkDatePickerValueProps,
  getDatePickerFinalFocus,
  getDatePickerInitialFocus,
  getDatePickerOrigin,
  getDatePickerPopupProps,
  getDatePickerTriggerProps,
} from '../src/datePicker'

/**
 * The DOM glue of the pickers without a framework: real elements stand in for the control, the
 * trigger and the popup. The behavior tests cover the same paths through every adapter.
 */

afterEach(() => {
  document.body.innerHTML = ''
})

function mount() {
  document.body.innerHTML = `
    <div id="control">
      <div><input data-type="month" /><input data-type="day" /></div>
      <button id="trigger"><span id="icon"></span></button>
    </div>
    <div id="popup">
      <button id="preset">Today</button>
      <div role="gridcell" data-value="2026-11-06" tabindex="-1"></div>
      <div role="gridcell" data-value="2026-11-07" tabindex="0" id="stop"></div>
    </div>
    <p id="outside"></p>`
  const get = (id: string) => document.getElementById(id)!
  return { get, segment: document.querySelector<HTMLElement>('input[data-type="day"]')! }
}

describe('getDatePickerOrigin', () => {
  it('knows a segment, the trigger and its children, and anything else', () => {
    const { get, segment } = mount()
    expect(getDatePickerOrigin(segment, get('trigger'))).toEqual({ from: 'segment', segment })
    expect(getDatePickerOrigin(get('trigger'), get('trigger'))).toEqual({
      from: 'trigger',
      segment: null,
    })
    expect(getDatePickerOrigin(get('icon'), get('trigger'))).toEqual({
      from: 'trigger',
      segment: null,
    })
    expect(getDatePickerOrigin(get('outside'), get('trigger'))).toBe(DEFAULT_DATE_PICKER_ORIGIN)
    expect(getDatePickerOrigin(null, get('trigger'))).toBe(DEFAULT_DATE_PICKER_ORIGIN)
  })
})

describe('getDatePickerInitialFocus', () => {
  it('finds the calendar tab stop, not the first tabbable element', () => {
    const { get } = mount()
    expect(getDatePickerInitialFocus(get('popup'))).toBe(get('stop'))
  })

  it('returns null before the calendar rendered', () => {
    const { get } = mount()
    get('stop').removeAttribute('tabindex')
    expect(getDatePickerInitialFocus(get('popup'))).toBe(null)
    expect(getDatePickerInitialFocus(null)).toBe(null)
  })
})

describe('getDatePickerFinalFocus', () => {
  it('returns the segment it was opened from while it is in the document', () => {
    const { get, segment } = mount()
    const origin = { from: 'segment', segment } as const
    expect(getDatePickerFinalFocus(origin, get('trigger') as HTMLElement)).toBe(segment)
  })

  it('falls back to the trigger when the segment is gone or the popup came from the trigger', () => {
    const { get, segment } = mount()
    const trigger = get('trigger') as HTMLElement
    segment.remove()
    expect(getDatePickerFinalFocus({ from: 'segment', segment }, trigger)).toBe(trigger)
    expect(getDatePickerFinalFocus({ from: 'trigger', segment: null }, trigger)).toBe(trigger)
    expect(getDatePickerFinalFocus(DEFAULT_DATE_PICKER_ORIGIN, trigger)).toBe(trigger)
  })
})

describe('props', () => {
  const labels = getDatePickerLabels(undefined)

  it('names the trigger and marks it aria-disabled while read only', () => {
    const base = { kind: 'single', labels, locale: 'en-US', value: null } as const
    expect(getDatePickerTriggerProps({ ...base, readOnly: false })).toEqual({
      'aria-label': 'Choose date',
      'aria-disabled': undefined,
    })
    expect(getDatePickerTriggerProps({ ...base, value: '2026-11-07', readOnly: true })).toEqual({
      'aria-label': 'Change date, Saturday, November 7, 2026',
      'aria-disabled': true,
    })
  })

  it('names the popup unless the application does', () => {
    const base = { kind: 'range', labels } as const
    expect(
      getDatePickerPopupProps({ ...base, labelledBy: undefined, ariaLabel: undefined }),
    ).toEqual({ 'aria-label': 'Choose dates' })
    expect(getDatePickerPopupProps({ ...base, labelledBy: 'title', ariaLabel: undefined })).toEqual(
      { 'aria-label': undefined },
    )
    expect(getDatePickerPopupProps({ ...base, labelledBy: undefined, ariaLabel: 'Stay' })).toEqual({
      'aria-label': 'Stay',
    })
  })
})

describe('checkDatePickerValueProps', () => {
  it('warns about a value that is not a month on a month picker', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    checkDatePickerValueProps({
      componentName: 'MonthPicker',
      kind: 'single',
      unit: 'month',
      value: '2026-11-07',
      defaultValue: undefined,
    })
    expect(spy).toHaveBeenCalledTimes(1)
    expect(String(spy.mock.calls[0][0])).toContain('MonthPicker: `value` must be')
    spy.mockRestore()
  })

  it('checks defaultValue when value is not given', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    checkDatePickerValueProps({
      componentName: 'YearPicker',
      kind: 'single',
      unit: 'year',
      value: undefined,
      defaultValue: '26',
    })
    expect(String(spy.mock.calls[0][0])).toContain('`defaultValue`')
    spy.mockRestore()
  })

  it('does not warn about a date picker or an exact value', () => {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    checkDatePickerValueProps({
      componentName: 'DatePicker',
      kind: 'single',
      unit: 'day',
      value: 'nonsense',
      defaultValue: undefined,
    })
    checkDatePickerValueProps({
      componentName: 'MonthPicker',
      kind: 'single',
      unit: 'month',
      value: '2026-11',
      defaultValue: undefined,
    })
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })
})
