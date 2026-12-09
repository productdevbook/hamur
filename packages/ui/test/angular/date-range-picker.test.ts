// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
} from '../../angular/date-range-picker/date-range-picker.ts'
import * as calendar from '../../styles/calendar.ts'
import * as picker from '../../styles/date-picker.ts'
import * as styles from '../../styles/date-range-picker.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  imports: [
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
  ],
  template: `
    <ng-container
      uiDateRangePicker
      locale="en-US"
      today="2026-11-07"
      (valueChange)="values.push($event.value)"
    >
      <div uiDateRangePickerControl aria-label="Stay" [class]="'mt-7'">
        <div uiDateRangePickerInput type="start"></div>
        <span uiDateRangePickerSeparator></span>
        <div uiDateRangePickerInput type="end"></div>
        <button uiDateRangePickerClear></button>
        <button uiDateRangePickerTrigger></button>
      </div>
      <ng-template uiDateRangePickerPortal>
        <div uiDateRangePickerPositioner>
          <div uiDateRangePickerPopup>
            <div uiDateRangePickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class Example {
  values: unknown[] = []
}

const text = (input: Element) =>
  [...input.querySelectorAll<HTMLInputElement>('input')].map((segment) => segment.value)

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

describe('DateRangePicker', () => {
  it('renders the control with two inputs of segments and a separator, with their classes', async () => {
    await render(Example)
    expect(classes(slot('date-range-picker-control')!)).toEqual(
      classesOf(
        cn(picker.datePickerControlClassName, styles.dateRangePickerControlClassName, 'mt-7'),
      ),
    )
    const inputs = document.querySelectorAll('[data-slot="date-range-picker-input"]')
    expect(inputs).toHaveLength(2)
    expect(classes(inputs[0])).toEqual(classesOf(styles.dateRangePickerInputClassName))
    expect(inputs[1].getAttribute('data-type')).toBe('end')
    expect(inputs[0].querySelectorAll('[data-slot="date-range-picker-segment"]')).toHaveLength(5)
    const separator = slot('date-range-picker-separator')!
    expect(classes(separator)).toEqual(classesOf(styles.dateRangePickerSeparatorClassName))
    expect(separator.textContent).toBe('–')
  })

  it('picks a range in two presses and fills both inputs', async () => {
    const { component } = await render(Example)
    slot('date-range-picker-trigger')!.click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('date-range-picker-popup')).not.toBeNull()
    })
    expect(classes(slot('date-range-picker-calendar')!)).toEqual(
      classesOf(calendar.calendarClassName),
    )
    cellOf('2026-11-10').click()
    await flush()
    expect(component.values).toEqual([])
    cellOf('2026-11-13').click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('date-range-picker-popup')).toBeNull()
    })
    expect(component.values).toEqual([{ start: '2026-11-10', end: '2026-11-13' }])
    const [start, end] = document.querySelectorAll('[data-slot="date-range-picker-input"]')
    expect(text(start)).toEqual(['11', '10', '2026'])
    expect(text(end)).toEqual(['11', '13', '2026'])
  })
})
