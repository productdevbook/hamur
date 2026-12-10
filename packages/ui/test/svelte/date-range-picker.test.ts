import { afterEach, describe, expect, it, vi } from 'vitest'
import * as calendar from '../../styles/calendar.ts'
import * as picker from '../../styles/date-picker.ts'
import * as styles from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import DateRangePickerFixture from './fixtures/DateRangePickerFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

describe('DateRangePicker', () => {
  it('renders the control with two inputs of segments and a separator, with their classes', async () => {
    await mount(DateRangePickerFixture, { class: 'mt-7' })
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
    expect(separator.textContent!.trim()).toBe('–')
  })

  it('picks a range in two presses and fills both inputs', async () => {
    const onValueChange = vi.fn()
    await mount(DateRangePickerFixture, { onValueChange })
    await interact(() => slot('date-range-picker-trigger')!.click())
    expect(slot('date-range-picker-calendar')!.getAttribute('class')).toBe(
      calendar.calendarClassName,
    )
    await interact(() => cellOf('2026-11-10').click())
    expect(onValueChange).not.toHaveBeenCalled()
    await interact(() => cellOf('2026-11-13').click())
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-13' })
    expect(slot('date-range-picker-popup')).toBeNull()
    const [start, end] = document.querySelectorAll('[data-slot="date-range-picker-input"]')
    const text = (input: Element) =>
      [...input.querySelectorAll<HTMLInputElement>('input')].map((segment) => segment.value)
    expect(text(start)).toEqual(['11', '10', '2026'])
    expect(text(end)).toEqual(['11', '13', '2026'])
  })
})
