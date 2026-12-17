import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as picker from '../../styles/date-picker.ts'
import {
  TimePicker,
  TimePickerClear,
  TimePickerColumn,
  TimePickerColumnLabel,
  TimePickerColumns,
  TimePickerControl,
  TimePickerInput,
  TimePickerList,
  TimePickerPopup,
  TimePickerPortal,
  TimePickerPositioner,
  TimePickerTrigger,
} from '../../vue/time-picker'
import {
  expectColumns,
  expectField,
  expectList,
  segmentValues,
  slot,
} from '../time-picker-fixture.ts'
import { unmountAll } from './mount.ts'
import { render } from './parts.ts'

afterEach(unmountAll)

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

function example(onValueChange?: (value: unknown) => void, columns = false) {
  return render(() =>
    h(TimePicker, { locale: 'en-US', min: '09:00', max: '11:00', onValueChange }, () => [
      h(TimePickerControl, { 'aria-label': 'Start', class: 'mt-7' }, () => [
        h(TimePickerInput),
        h(TimePickerClear),
        h(TimePickerTrigger),
      ]),
      h(TimePickerPortal, null, () =>
        h(TimePickerPositioner, null, () =>
          h(TimePickerPopup, null, () =>
            columns
              ? h(TimePickerColumns, null, () =>
                  (['hour', 'minute'] as const).map((type) =>
                    h('div', { key: type }, [
                      h(TimePickerColumnLabel, { type }),
                      h(TimePickerColumn, { type }),
                    ]),
                  ),
                )
              : h(TimePickerList, { step: 3600 }),
          ),
        ),
      ),
    ]),
  )
}

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(`[data-slot="time-picker-option"][data-value="${value}"]`)!

describe('TimePicker', () => {
  it('renders the field with its classes', async () => {
    await example()
    expectField('time-picker', picker.datePickerControlClassName, picker.datePickerInputClassName)
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await example(onValueChange)
    slot('time-picker-trigger')!.click()
    await settle()
    expectList('time-picker')
    optionOf('10:00').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('10:00')
    expect(slot('time-picker-popup')).toBeNull()
    expect(segmentValues(slot('time-picker-input')!).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await example(undefined, true)
    slot('time-picker-trigger')!.click()
    await settle()
    expectColumns('time-picker')
  })
})
