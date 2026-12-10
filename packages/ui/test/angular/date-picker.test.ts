// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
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
} from '../../angular/date-picker/date-picker.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as calendar from '../../styles/calendar.ts'
import * as styles from '../../styles/date-picker.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [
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
]

const popup = `
  <ng-template uiDatePickerPortal>
    <div uiDatePickerPositioner>
      <div uiDatePickerPopup>
        <div uiDatePickerCalendar></div>
        <button uiDatePickerPreset [value]="today">Today</button>
        <button uiDatePickerClose>Close</button>
      </div>
    </div>
  </ng-template>
`

@Component({
  imports: parts,
  template: `
    <ng-container
      uiDatePicker
      locale="en-US"
      today="2026-11-07"
      [defaultValue]="defaultValue"
      (valueChange)="values.push($event.value)"
    >
      <div uiDatePickerControl aria-label="Due date" [class]="'mt-7'">
        <div uiDatePickerInput></div>
        <button uiDatePickerClear></button>
        <button uiDatePickerTrigger></button>
      </div>
      ${popup}
    </ng-container>
  `,
})
class Example {
  values: unknown[] = []
  defaultValue: string | undefined = '2026-11-12'
  today = (today: `${number}-${number}-${number}`) => today
}

@Component({
  imports: parts,
  template: `
    <ng-container
      uiDatePicker
      locale="en-US"
      today="2026-11-07"
      [visibleMonths]="2"
      [defaultOpen]="true"
    >
      <div uiDatePickerControl aria-label="Trip"><button uiDatePickerTrigger></button></div>
      ${popup}
    </ng-container>
  `,
})
class TwoMonths {
  today = (today: `${number}-${number}-${number}`) => today
}

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!
const segments = () => [
  ...document.querySelectorAll<HTMLInputElement>('[data-slot="date-picker-segment"]'),
]

const open = async () => {
  slot('date-picker-trigger')!.click()
  await vi.waitFor(async () => {
    await flush()
    expect(slot('date-picker-popup')).not.toBeNull()
  })
}

describe('DatePicker', () => {
  it('renders the control, the segments, the clear button and the trigger with their classes', async () => {
    await render(Example)
    expect(classes(slot('date-picker-control')!)).toEqual(
      classesOf(cn(styles.datePickerControlClassName, 'mt-7')),
    )
    expect(classes(slot('date-picker-input')!)).toEqual(classesOf(styles.datePickerInputClassName))
    expect(segments().map((s) => s.getAttribute('data-type'))).toEqual([
      'month',
      'literal',
      'day',
      'literal',
      'year',
    ])
    expect(segments()[0].tagName).toBe('INPUT')
    expect(classes(segments()[0])).toEqual(classesOf(styles.datePickerSegmentClassName))
    expect(classes(slot('date-picker-clear')!)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.datePickerClearClassName),
      ),
    )
    expect(slot('date-picker-clear')!.getAttribute('aria-label')).toBe('Clear')
    expect(slot('date-picker-clear')!.querySelector('svg')).not.toBeNull()
    const trigger = slot('date-picker-trigger')!
    expect(classes(trigger)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          styles.datePickerTriggerClassName,
        ),
      ),
    )
    expect(trigger.querySelector('svg rect')).not.toBeNull()
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
  })

  it('opens a popup built from popover and calendar, and a pressed day sets the value and closes', async () => {
    const { component } = await render(Example)
    component.defaultValue = undefined
    expect(slot('date-picker-popup')).toBeNull()
    await open()
    expect(classes(slot('date-picker-positioner')!)).toEqual(
      classesOf(popoverContentPositionerClassName),
    )
    expect(classes(slot('date-picker-popup')!)).toEqual(
      classesOf(cn(popoverContentClassName, styles.datePickerPopupClassName)),
    )
    expect(classes(slot('date-picker-calendar')!)).toEqual(classesOf(calendar.calendarClassName))
    expect(slot('calendar-heading')!.textContent).toBe('November 2026')
    cellOf('2026-11-18').click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('date-picker-popup')).toBeNull()
    })
    expect(component.values).toEqual(['2026-11-18'])
    const [month, , day, , year] = segments()
    expect([month.value, day.value, year.value]).toEqual(['11', '18', '2026'])
  })

  it('names the popup calendar and closes from Close', async () => {
    await render(Example)
    await open()
    expect(slot('date-picker-calendar')!.getAttribute('aria-label')).not.toBeNull()
    expect(classes(slot('date-picker-close')!)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'outline', size: 'sm' }), styles.datePickerCloseClassName),
      ),
    )
    slot('date-picker-close')!.click()
    await vi.waitFor(async () => {
      await flush()
      expect(slot('date-picker-popup')).toBeNull()
    })
  })

  it('sets a preset as the value', async () => {
    const { component } = await render(Example)
    await open()
    const preset = slot('date-picker-preset')!
    expect(classes(preset)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'sm' }), styles.datePickerPresetClassName),
      ),
    )
    preset.click()
    await flush()
    expect(component.values).toEqual(['2026-11-07'])
  })

  it('draws two grids when the picker shows two months', async () => {
    await render(TwoMonths)
    await vi.waitFor(async () => {
      await flush()
      expect(document.querySelectorAll('[data-slot="calendar-grid"]')).toHaveLength(2)
    })
  })
})
