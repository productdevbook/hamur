import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  TimeRangePicker,
  TimeRangePickerClear,
  TimeRangePickerColumn,
  TimeRangePickerColumnLabel,
  TimeRangePickerColumns,
  TimeRangePickerControl,
  TimeRangePickerInput,
  TimeRangePickerList,
  TimeRangePickerPopup,
  TimeRangePickerPortal,
  TimeRangePickerPositioner,
  TimeRangePickerSeparator,
  TimeRangePickerTrigger,
} from '../../vue/time-range-picker'
import { expectColumns, expectList, segmentValues, slot, slots } from '../time-picker-fixture.ts'
import { expectRangeField } from '../time-range-picker-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

function example(onValueChange?: (value: unknown) => void, columns = false) {
  return render(() =>
    h(TimeRangePicker, { locale: 'en-US', min: '09:00', max: '11:00', onValueChange }, () => [
      h(TimeRangePickerControl, { 'aria-label': 'Shift', class: 'mt-7' }, () => [
        h(TimeRangePickerInput, { type: 'start' }),
        h(TimeRangePickerSeparator),
        h(TimeRangePickerInput, { type: 'end' }),
        h(TimeRangePickerClear),
        h(TimeRangePickerTrigger),
      ]),
      h(TimeRangePickerPortal, null, () =>
        h(TimeRangePickerPositioner, null, () =>
          h(TimeRangePickerPopup, null, () =>
            columns
              ? h(TimeRangePickerColumns, null, () =>
                  (['hour', 'minute'] as const).map((type) =>
                    h('div', { key: type }, [
                      h(TimeRangePickerColumnLabel, { type }),
                      h(TimeRangePickerColumn, { type }),
                    ]),
                  ),
                )
              : h(TimeRangePickerList, { step: 3600 }),
          ),
        ),
      ),
    ]),
  )
}

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="time-range-picker-option"][data-value="${value}"]`,
  )!

describe('TimeRangePicker', () => {
  it('renders the field with its classes', async () => {
    await example()
    expectRangeField()
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await example(onValueChange)
    slot('time-range-picker-trigger')!.click()
    await settle()
    expectList('time-range-picker')
    optionOf('09:00').click()
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    optionOf('10:00').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '09:00', end: '10:00' })
    expect(slot('time-range-picker-popup')).toBeNull()
    const [start, end] = slots('time-range-picker-input')
    expect(segmentValues(start).slice(0, 2)).toEqual(['9', '00'])
    expect(segmentValues(end).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await example(undefined, true)
    slot('time-range-picker-trigger')!.click()
    await settle()
    expectColumns('time-range-picker')
  })
})
