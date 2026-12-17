import { afterEach, describe, expect, it, vi } from 'vitest'
import { For } from 'solid-js'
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
} from '../../solid/time-range-picker.tsx'
import { expectColumns, expectList, segmentValues, slot, slots } from '../time-picker-fixture.ts'
import { expectRangeField } from '../time-range-picker-fixture.ts'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example({
  onValueChange,
  columns = false,
}: {
  onValueChange?: (value: unknown) => void
  columns?: boolean
}) {
  return (
    <TimeRangePicker locale="en-US" min="09:00" max="11:00" onValueChange={onValueChange}>
      <TimeRangePickerControl aria-label="Shift" class="mt-7">
        <TimeRangePickerInput type="start" />
        <TimeRangePickerSeparator />
        <TimeRangePickerInput type="end" />
        <TimeRangePickerClear />
        <TimeRangePickerTrigger />
      </TimeRangePickerControl>
      <TimeRangePickerPortal>
        <TimeRangePickerPositioner>
          <TimeRangePickerPopup>
            {columns ? (
              <TimeRangePickerColumns>
                <For each={['hour', 'minute'] as const}>
                  {(type) => (
                    <div>
                      <TimeRangePickerColumnLabel type={type} />
                      <TimeRangePickerColumn type={type} />
                    </div>
                  )}
                </For>
              </TimeRangePickerColumns>
            ) : (
              <TimeRangePickerList step={3600} />
            )}
          </TimeRangePickerPopup>
        </TimeRangePickerPositioner>
      </TimeRangePickerPortal>
    </TimeRangePicker>
  )
}

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(
    `[data-slot="time-range-picker-option"][data-value="${value}"]`,
  )!

describe('TimeRangePicker', () => {
  it('renders the field with its classes', async () => {
    await render(() => <Example />)
    expectRangeField()
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await render(() => <Example onValueChange={onValueChange} />)
    await interact(() => slot('time-range-picker-trigger')!.click())
    expectList('time-range-picker')
    await interact(() => optionOf('09:00').click())
    expect(onValueChange).not.toHaveBeenCalled()
    await interact(() => optionOf('10:00').click())
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '09:00', end: '10:00' })
    expect(slot('time-range-picker-popup')).toBeNull()
    const [start, end] = slots('time-range-picker-input')
    expect(segmentValues(start).slice(0, 2)).toEqual(['9', '00'])
    expect(segmentValues(end).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await render(() => <Example columns />)
    await interact(() => slot('time-range-picker-trigger')!.click())
    expectColumns('time-range-picker')
  })
})
