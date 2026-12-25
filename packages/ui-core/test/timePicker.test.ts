import { describe, expect, it, vi } from 'vitest'
import single from '../../../scripts/ui/reports/docs/time-picker.json'
import range from '../../../scripts/ui/reports/docs/time-range-picker.json'
import { emptyFieldParts, resolveFieldConfig } from '../src/dateField'
import {
  applyTimeRangeInput,
  getTimeColumnOptions,
  getTimeColumnValues,
  getTimeListOptions,
  getTimePickerColumnTypes,
  getTimePickerInitialKey,
  getTimePickerLabels,
  getTimePickerTriggerLabel,
  getTimeRangeEndSlots,
  getTimeSlots,
  isTimeAllowed,
  isTimePickerValueEqual,
  readTimePickerValue,
  resolveTimePickerPreset,
  resolveTimeRangeInputs,
  syncTimeRangeInputs,
} from '../src/timePicker'

const config12 = resolveFieldConfig({ kind: 'time', locale: 'en-US' })
const config24 = resolveFieldConfig({ kind: 'time', locale: 'en-GB' })
const keys = (options: { key: string }[]) => options.map((option) => option.key)

describe('time picker reference', () => {
  it.each([
    { doc: single, label: 'Choose time' },
    { doc: range, label: 'Choose times' },
  ])('describes the popup and time presets for $label', ({ doc, label }) => {
    const popup = doc.parts.find((part) => part.name === 'Popup')
    const preset = doc.parts.find((part) => part.name === 'Preset')
    expect(popup?.description).toContain(label)
    expect(popup?.description).toContain('option')
    expect(preset?.description).not.toContain('date')
    expect(preset?.props.find((prop) => prop.name === 'value')?.description).toContain('now')
  })
})

describe('labels', () => {
  const labels = getTimePickerLabels({ list: 'Slots' })

  it('names the trigger for no value and for a value, in the locale and cycle', () => {
    expect(getTimePickerTriggerLabel('single', labels, config12, null)).toBe('Choose time')
    expect(getTimePickerTriggerLabel('single', labels, config12, '21:30')).toBe(
      'Change time, 9:30 PM',
    )
    expect(getTimePickerTriggerLabel('single', labels, config24, '21:30')).toBe(
      'Change time, 21:30',
    )
    expect(
      getTimePickerTriggerLabel('range', labels, config24, { start: '09:00', end: '17:00' }),
    ).toBe('Change times, 9:00 to 17:00')
  })

  it('applies overrides and keeps the defaults', () => {
    expect(labels.list).toBe('Slots')
    expect(labels.hourColumn).toBe('Hours')
    expect(labels.endBeforeStart).toBe('End time is before start time')
  })
})

describe('values', () => {
  it('reads a time, a range kept as given, and rejects anything else', () => {
    expect(readTimePickerValue('single', '09:30')).toEqual({ value: '09:30', valid: true })
    expect(readTimePickerValue('single', 'soon')).toEqual({ value: null, valid: false })
    expect(readTimePickerValue('range', { start: '22:00', end: '02:00' }).value).toEqual({
      start: '22:00',
      end: '02:00',
    })
  })

  it('compares times by their value, not their text', () => {
    expect(isTimePickerValueEqual('single', '09:30', '09:30:00')).toBe(true)
    expect(isTimePickerValueEqual('single', '09:30', null)).toBe(false)
  })

  it('resolves a preset of now only once now is known', () => {
    const preset = (now: string) => now as never
    expect(resolveTimePickerPreset(preset, null)).toBeNull()
    expect(resolveTimePickerPreset(preset, '10:15')).toBe('10:15')
  })
})

describe('slots', () => {
  it('falls back to the default step when a positive step rounds to zero', () => {
    const push = Array.prototype.push
    let slots
    try {
      Array.prototype.push = function (...items) {
        if (this.length > 10 && items[0] === '09:00:00.000') throw new Error('step did not advance')
        return push.apply(this, items)
      }
      slots = getTimeSlots({ min: '09:00', max: '09:01', step: 0.0001 })
    } finally {
      Array.prototype.push = push
    }
    expect(slots).toEqual(['09:00'])
  })

  it('lists the day from midnight at the step', () => {
    const slots = getTimeSlots({ step: 3600 })
    expect(slots).toHaveLength(24)
    expect(slots[0]).toBe('00:00')
    expect(slots[23]).toBe('23:00')
  })

  it('starts at min and ends at max', () => {
    expect(getTimeSlots({ min: '09:00', max: '11:00', step: 1800 })).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
    ])
  })

  it('wraps through midnight when min is after max', () => {
    expect(getTimeSlots({ min: '22:00', max: '01:00', step: 3600 })).toEqual([
      '22:00',
      '23:00',
      '00:00',
      '01:00',
    ])
  })

  it('carries seconds when the step is not whole minutes', () => {
    expect(getTimeSlots({ min: '09:00', max: '09:01', step: 30 })).toEqual([
      '09:00:00',
      '09:00:30',
      '09:01:00',
    ])
  })

  it("offers a range's ends after the start, through midnight when overnight", () => {
    const slots = getTimeSlots({ step: 3600 * 6 })
    expect(getTimeRangeEndSlots(slots, '12:00', false)).toEqual(['18:00'])
    expect(getTimeRangeEndSlots(slots, '12:00', true)).toEqual(['18:00', '00:00', '06:00'])
  })
})

describe('allowed times', () => {
  it('honours min, max, a wrapping range and isTimeUnavailable', () => {
    expect(isTimeAllowed('08:00', { min: '09:00' })).toBe(false)
    expect(isTimeAllowed('23:00', { min: '22:00', max: '02:00' })).toBe(true)
    expect(isTimeAllowed('12:00', { min: '22:00', max: '02:00' })).toBe(false)
    expect(isTimeAllowed('12:00', { isTimeUnavailable: (time) => time === '12:00' })).toBe(false)
  })
})

describe('the List', () => {
  it('labels each time in the locale and marks the value and the unavailable times', () => {
    const options = getTimeListOptions(config12, ['09:00', '09:30', '10:00'], {
      value: '09:30',
      max: '09:45',
    })
    expect(options.map((option) => option.label)).toEqual(['9:00 AM', '9:30 AM', '10:00 AM'])
    expect(options.map((option) => option.selected)).toEqual([false, true, false])
    expect(options.map((option) => option.unavailable)).toEqual([false, false, true])
  })

  it('leaves unavailable times out with hideUnavailable', () => {
    const options = getTimeListOptions(config24, ['09:00', '10:00'], {
      value: null,
      max: '09:45',
      hideUnavailable: true,
    })
    expect(keys(options)).toEqual(['09:00'])
  })
})

describe('the Columns', () => {
  it('lists 12, 1 … 11 in a 12-hour cycle and 0 … 23 in a 24-hour one', () => {
    expect(getTimeColumnValues(config12, 'hour')).toEqual([12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
    expect(getTimeColumnValues(config24, 'hour')).toHaveLength(24)
    expect(getTimeColumnValues(config24, 'minute', 15)).toEqual([0, 15, 30, 45])
  })

  it('shows the columns of the field in its order', () => {
    expect(getTimePickerColumnTypes(config12)).toEqual(['hour', 'minute', 'dayPeriod'])
    expect(getTimePickerColumnTypes(config24)).toEqual(['hour', 'minute'])
    const seconds = resolveFieldConfig({ kind: 'time', locale: 'en-GB', granularity: 'second' })
    expect(getTimePickerColumnTypes(seconds)).toEqual(['hour', 'minute', 'second'])
  })

  it('names an hour with its period and leaves the padded minute named by its label', () => {
    const parts = { ...emptyFieldParts(), dayPeriod: 1 }
    const hours = getTimeColumnOptions(config12, parts, 'hour', {})
    expect(hours.find((option) => option.value === 9)?.name).toBe('9 PM')
    const minutes = getTimeColumnOptions(config12, parts, 'minute', {})
    expect(minutes[5]?.label).toBe('05')
    expect(minutes[5]?.name).toBeUndefined()
  })

  it('marks an hour unavailable for the chosen period and a minute for the chosen hour', () => {
    const bounds = { min: '09:00', max: '17:30' }
    const morning = { ...emptyFieldParts(), dayPeriod: 0 }
    const hours = getTimeColumnOptions(config12, morning, 'hour', bounds)
    expect(hours.find((option) => option.value === 8)?.unavailable).toBe(true)
    expect(hours.find((option) => option.value === 9)?.unavailable).toBe(false)
    const five = { ...emptyFieldParts(), hour: 5, dayPeriod: 1 }
    const minutes = getTimeColumnOptions(config12, five, 'minute', bounds)
    expect(minutes.find((option) => option.value === 30)?.unavailable).toBe(false)
    expect(minutes.find((option) => option.value === 31)?.unavailable).toBe(true)
  })

  it('keeps minutes available while the hour is empty', () => {
    const minutes = getTimeColumnOptions(config24, emptyFieldParts(), 'minute', {
      min: '09:00',
      max: '09:10',
    })
    expect(minutes.every((option) => !option.unavailable)).toBe(true)
  })
})

describe('initial focus', () => {
  const list = (value: string | null) =>
    getTimeListOptions(config24, getTimeSlots({ step: 3600 }), { value, min: '06:00' })

  it('starts on the selected option', () => {
    expect(getTimePickerInitialKey(config24, list('10:00'), { now: '15:20' })).toBe('10:00')
  })

  it("starts at or after the field's time, then now, then the first allowed", () => {
    expect(getTimePickerInitialKey(config24, list(null), { time: '10:20', now: '15:20' })).toBe(
      '11:00',
    )
    expect(getTimePickerInitialKey(config24, list(null), { now: '15:20' })).toBe('16:00')
    expect(getTimePickerInitialKey(config24, list(null), { now: '23:20' })).toBe('06:00')
    expect(getTimePickerInitialKey(config24, list(null), {})).toBe('06:00')
  })

  it('asks the app about a bounded number of times for an hour with no free time', () => {
    const isTimeUnavailable = vi.fn(() => true)
    const config = resolveFieldConfig({ kind: 'time', locale: 'en-GB', granularity: 'millisecond' })
    const hours = getTimeColumnOptions(config, emptyFieldParts(), 'hour', { isTimeUnavailable })
    expect(hours.every((option) => option.unavailable)).toBe(true)
    expect(isTimeUnavailable.mock.calls.length).toBeLessThanOrEqual(24 * 61)
  })

  it('starts a Column at the part of now', () => {
    const hours = getTimeColumnOptions(config24, emptyFieldParts(), 'hour', {})
    expect(getTimePickerInitialKey(config24, hours, { now: '15:20' })).toBe('15')
  })
})

describe('range inputs', () => {
  it('reports an end before the start unless overnight', () => {
    expect(resolveTimeRangeInputs({ start: '22:00', end: '02:00' }, false).error).toBe(
      'end-before-start',
    )
    expect(resolveTimeRangeInputs({ start: '22:00', end: '02:00' }, true)).toEqual({
      value: { start: '22:00', end: '02:00' },
      error: null,
    })
  })

  it('commits once both inputs form a range and keeps inputs the value resolves to', () => {
    const first = applyTimeRangeInput({ start: null, end: null }, 'start', '09:00', null, false)
    expect(first.commit).toBeNull()
    const second = applyTimeRangeInput(first.inputs, 'end', '17:00', null, false)
    expect(second.commit).toEqual({ value: { start: '09:00', end: '17:00' } })
    expect(syncTimeRangeInputs(second.inputs, { start: '09:00', end: '17:00' }, false)).toBe(
      second.inputs,
    )
    expect(syncTimeRangeInputs(second.inputs, null, false)).toEqual({ start: null, end: null })
  })
})
