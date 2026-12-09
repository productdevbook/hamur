import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DatePicker,
  DatePickerCalendar,
  DatePickerClear,
  DatePickerClose,
  DatePickerControl,
  DatePickerInput,
  DatePickerPopup,
  DatePickerPortal,
  DatePickerPositioner,
  DatePickerPreset,
  DatePickerTrigger,
} from '../../solid/date-picker.tsx'
import { buttonVariants } from '../../styles/button.ts'
import * as calendar from '../../styles/calendar.ts'
import * as styles from '../../styles/date-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example({
  onValueChange,
  defaultValue,
}: {
  onValueChange?: (value: string | null) => void
  defaultValue?: `${number}-${number}-${number}`
}) {
  return (
    <DatePicker
      locale="en-US"
      today="2026-11-07"
      defaultValue={defaultValue}
      onValueChange={onValueChange}
    >
      <DatePickerControl aria-label="Due date" class="mt-7">
        <DatePickerInput />
        <DatePickerClear />
        <DatePickerTrigger />
      </DatePickerControl>
      <DatePickerPortal>
        <DatePickerPositioner>
          <DatePickerPopup>
            <DatePickerCalendar />
            <DatePickerPreset value={(today) => today}>Today</DatePickerPreset>
            <DatePickerClose>Close</DatePickerClose>
          </DatePickerPopup>
        </DatePickerPositioner>
      </DatePickerPortal>
    </DatePicker>
  )
}

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

describe('DatePicker', () => {
  it('renders the control, the segments, the clear button and the trigger with their classes', async () => {
    await render(() => <Example defaultValue="2026-11-12" />)
    expect(slot('date-picker-control')!.getAttribute('class')).toBe(
      cn(styles.datePickerControlClassName, 'mt-7'),
    )
    expect(slot('date-picker-input')!.getAttribute('class')).toBe(styles.datePickerInputClassName)
    const segments = [
      ...document.querySelectorAll<HTMLElement>('[data-slot="date-picker-segment"]'),
    ]
    expect(segments.map((s) => s.getAttribute('data-type'))).toEqual([
      'month',
      'literal',
      'day',
      'literal',
      'year',
    ])
    expect(segments[0].tagName).toBe('INPUT')
    expect(segments[0].getAttribute('class')).toBe(styles.datePickerSegmentClassName)
    expect(slot('date-picker-clear')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.datePickerClearClassName),
    )
    expect(slot('date-picker-clear')!.getAttribute('aria-label')).toBe('Clear')
    expect(slot('date-picker-clear')!.querySelector('svg')).not.toBeNull()
    const trigger = slot('date-picker-trigger')!
    expect(trigger.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), styles.datePickerTriggerClassName),
    )
    expect(trigger.querySelector('svg rect')).not.toBeNull()
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  })

  it('opens a popup built from popover and calendar, and a pressed day sets the value and closes', async () => {
    const onValueChange = vi.fn()
    await render(() => <Example onValueChange={onValueChange} />)
    expect(slot('date-picker-popup')).toBeNull()
    await interact(() => slot('date-picker-trigger')!.click())
    expect(slot('date-picker-positioner')!.getAttribute('class')).toBe(
      popoverContentPositionerClassName,
    )
    expect(slot('date-picker-popup')!.getAttribute('class')).toBe(
      cn(popoverContentClassName, styles.datePickerPopupClassName),
    )
    expect(slot('date-picker-calendar')!.getAttribute('class')).toBe(calendar.calendarClassName)
    expect(slot('calendar-heading')!.textContent).toBe('November 2026')
    await interact(() => cellOf('2026-11-18').click())
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-18')
    expect(slot('date-picker-popup')).toBeNull()
    const [month, , day, , year] = [
      ...document.querySelectorAll<HTMLInputElement>('[data-slot="date-picker-segment"]'),
    ]
    expect([month.value, day.value, year.value]).toEqual(['11', '18', '2026'])
  })

  it('names the popup calendar and closes from Close', async () => {
    await render(() => <Example />)
    await interact(() => slot('date-picker-trigger')!.click())
    expect(slot('date-picker-calendar')!.getAttribute('aria-label')).not.toBeNull()
    expect(slot('date-picker-close')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.datePickerCloseClassName),
    )
    await interact(() => slot('date-picker-close')!.click())
    expect(slot('date-picker-popup')).toBeNull()
  })

  it('sets a preset as the value', async () => {
    const onValueChange = vi.fn()
    await render(() => <Example onValueChange={onValueChange} />)
    await interact(() => slot('date-picker-trigger')!.click())
    const preset = slot('date-picker-preset')!
    expect(preset.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'sm' }), styles.datePickerPresetClassName),
    )
    await interact(() => preset.click())
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
  })

  it('draws two grids when the calendar is given two months', async () => {
    await render(() => (
      <DatePicker locale="en-US" today="2026-11-07" visibleMonths={2} defaultOpen>
        <DatePickerControl aria-label="Trip">
          <DatePickerTrigger />
        </DatePickerControl>
        <DatePickerPortal>
          <DatePickerPositioner>
            <DatePickerPopup>
              <DatePickerCalendar months={2} />
            </DatePickerPopup>
          </DatePickerPositioner>
        </DatePickerPortal>
      </DatePicker>
    ))
    expect(document.querySelectorAll('[data-slot="calendar-grid"]')).toHaveLength(2)
  })
})
