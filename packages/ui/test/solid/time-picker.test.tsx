import { afterEach, describe, expect, it, vi } from 'vitest'
import { For } from 'solid-js'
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
} from '../../solid/time-picker.tsx'
import * as picker from '../../styles/date-picker.ts'
import {
  expectColumns,
  expectField,
  expectList,
  segmentValues,
  slot,
} from '../time-picker-fixture.ts'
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
    <TimePicker locale="en-US" min="09:00" max="11:00" onValueChange={onValueChange}>
      <TimePickerControl aria-label="Start" class="mt-7">
        <TimePickerInput />
        <TimePickerClear />
        <TimePickerTrigger />
      </TimePickerControl>
      <TimePickerPortal>
        <TimePickerPositioner>
          <TimePickerPopup>
            {columns ? (
              <TimePickerColumns>
                <For each={['hour', 'minute'] as const}>
                  {(type) => (
                    <div>
                      <TimePickerColumnLabel type={type} />
                      <TimePickerColumn type={type} />
                    </div>
                  )}
                </For>
              </TimePickerColumns>
            ) : (
              <TimePickerList step={3600} />
            )}
          </TimePickerPopup>
        </TimePickerPositioner>
      </TimePickerPortal>
    </TimePicker>
  )
}

const optionOf = (value: string) =>
  document.querySelector<HTMLElement>(`[data-slot="time-picker-option"][data-value="${value}"]`)!

describe('TimePicker', () => {
  it('renders the field with its classes', async () => {
    await render(() => <Example />)
    expectField('time-picker', picker.datePickerControlClassName, picker.datePickerInputClassName)
  })

  it('opens a list of times, each with its classes, and picks one', async () => {
    const onValueChange = vi.fn()
    await render(() => <Example onValueChange={onValueChange} />)
    await interact(() => slot('time-picker-trigger')!.click())
    expectList('time-picker')
    await interact(() => optionOf('10:00').click())
    expect(onValueChange.mock.calls[0][0]).toBe('10:00')
    expect(slot('time-picker-popup')).toBeNull()
    expect(segmentValues(slot('time-picker-input')!).slice(0, 2)).toEqual(['10', '00'])
  })

  it('opens columns with their labels, each with its classes', async () => {
    await render(() => <Example columns />)
    await interact(() => slot('time-picker-trigger')!.click())
    expectColumns('time-picker')
  })
})
