import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as calendar from '../../styles/calendar.ts'
import * as picker from '../../styles/date-picker.ts'
import * as styles from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import {
  DateRangePicker,
  DateRangePickerCalendar,
  DateRangePickerClear,
  DateRangePickerControl,
  DateRangePickerInput,
  DateRangePickerPopup,
  DateRangePickerPortal,
  DateRangePickerPositioner,
  DateRangePickerSeparator,
  DateRangePickerTrigger,
} from '../../vue/date-range-picker'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

function example(onValueChange?: (value: unknown) => void) {
  return render(() =>
    h(DateRangePicker, { locale: 'en-US', today: '2026-11-07', onValueChange }, () => [
      h(DateRangePickerControl, { 'aria-label': 'Stay', class: 'mt-7' }, () => [
        h(DateRangePickerInput, { type: 'start' }),
        h(DateRangePickerSeparator),
        h(DateRangePickerInput, { type: 'end' }),
        h(DateRangePickerClear),
        h(DateRangePickerTrigger),
      ]),
      h(DateRangePickerPortal, null, () =>
        h(DateRangePickerPositioner, null, () =>
          h(DateRangePickerPopup, null, () => h(DateRangePickerCalendar)),
        ),
      ),
    ]),
  )
}

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

const text = (input: Element) =>
  [...input.querySelectorAll<HTMLInputElement>('input')].map((segment) => segment.value)

describe('DateRangePicker', () => {
  it('renders the control with two inputs of segments and a separator, with their classes', async () => {
    await example()
    expect(slot('date-range-picker-control')!.getAttribute('class')).toBe(
      cn(picker.datePickerControlClassName, styles.dateRangePickerControlClassName, 'mt-7'),
    )
    const inputs = document.querySelectorAll('[data-slot="date-range-picker-input"]')
    expect(inputs).toHaveLength(2)
    expect(inputs[0].getAttribute('class')).toBe(styles.dateRangePickerInputClassName)
    expect(inputs[1].getAttribute('data-type')).toBe('end')
    expect(inputs[0].querySelectorAll('[data-slot="date-range-picker-segment"]')).toHaveLength(5)
    const separator = slot('date-range-picker-separator')!
    expect(separator.getAttribute('class')).toBe(styles.dateRangePickerSeparatorClassName)
    expect(separator.textContent).toBe('–')
  })

  it('picks a range in two presses and fills both inputs', async () => {
    const onValueChange = vi.fn()
    await example(onValueChange)
    slot('date-range-picker-trigger')!.click()
    await settle()
    expect(slot('date-range-picker-calendar')!.getAttribute('class')).toBe(
      calendar.calendarClassName,
    )
    cellOf('2026-11-10').click()
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    cellOf('2026-11-13').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-13' })
    expect(slot('date-range-picker-popup')).toBeNull()
    const [start, end] = document.querySelectorAll('[data-slot="date-range-picker-input"]')
    expect(text(start)).toEqual(['11', '10', '2026'])
    expect(text(end)).toEqual(['11', '13', '2026'])
  })
})
