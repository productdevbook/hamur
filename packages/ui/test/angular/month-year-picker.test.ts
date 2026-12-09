// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { MonthCalendar } from '../../angular/month-calendar/month-calendar.ts'
import { MonthField, MonthFieldInput } from '../../angular/month-field/month-field.ts'
import {
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerTrigger,
} from '../../angular/month-picker/month-picker.ts'
import { MonthRangeCalendar } from '../../angular/month-range-calendar/month-range-calendar.ts'
import {
  MonthRangePicker,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerSeparator,
} from '../../angular/month-range-picker/month-range-picker.ts'
import { YearCalendar } from '../../angular/year-calendar/year-calendar.ts'
import { YearField, YearFieldInput } from '../../angular/year-field/year-field.ts'
import {
  YearPicker,
  YearPickerCalendar,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerTrigger,
} from '../../angular/year-picker/year-picker.ts'
import { YearRangeCalendar } from '../../angular/year-range-calendar/year-range-calendar.ts'
import {
  YearRangePicker,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerSeparator,
} from '../../angular/year-range-picker/year-range-picker.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as month from '../../styles/month-calendar.ts'
import * as monthField from '../../styles/month-field.ts'
import * as monthPicker from '../../styles/month-picker.ts'
import * as monthRangePicker from '../../styles/month-range-picker.ts'
import { popoverContentClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import * as year from '../../styles/year-calendar.ts'
import * as yearField from '../../styles/year-field.ts'
import * as yearPicker from '../../styles/year-picker.ts'
import * as yearRangePicker from '../../styles/year-range-picker.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const pinned = `today="2026-11-07" locale="en-US"`

const cellOf = (value: string) => document.querySelector<HTMLElement>(`[data-value="${value}"]`)!
const segmentTypes = (name: string) =>
  [...document.querySelectorAll(`[data-slot="${name}"]`)].map((s) => s.getAttribute('data-type'))
const press = async (element: HTMLElement) => {
  element.click()
  await flush()
}

@Component({
  imports: [MonthCalendar],
  template: `<div
    uiMonthCalendar
    ${pinned}
    aria-label="Billing month"
    (valueChange)="values.push($event.value)"
  ></div>`,
})
class MonthPressed {
  values: unknown[] = []
}

@Component({
  imports: [MonthRangeCalendar],
  template: `<div
    uiMonthRangeCalendar
    ${pinned}
    aria-label="Reporting period"
    (valueChange)="values.push($event.value)"
  ></div>`,
})
class MonthRangePressed {
  values: unknown[] = []
}

@Component({
  imports: [YearCalendar],
  template: `<div
    uiYearCalendar
    ${pinned}
    aria-label="Graduation year"
    (valueChange)="values.push($event.value)"
  ></div>`,
})
class YearPressed {
  values: unknown[] = []
}

@Component({
  imports: [
    MonthPicker,
    MonthPickerCalendar,
    MonthPickerControl,
    MonthPickerInput,
    MonthPickerPopup,
    MonthPickerPortal,
    MonthPickerPositioner,
    MonthPickerTrigger,
  ],
  template: `
    <ng-container uiMonthPicker ${pinned} (valueChange)="values.push($event.value)">
      <div uiMonthPickerControl aria-label="Billing month">
        <div uiMonthPickerInput></div>
        <button uiMonthPickerTrigger></button>
      </div>
      <ng-template uiMonthPickerPortal>
        <div uiMonthPickerPositioner>
          <div uiMonthPickerPopup>
            <div uiMonthPickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class MonthPickerExample {
  values: unknown[] = []
}

@Component({
  imports: [
    YearPicker,
    YearPickerCalendar,
    YearPickerControl,
    YearPickerInput,
    YearPickerPopup,
    YearPickerPortal,
    YearPickerPositioner,
    YearPickerTrigger,
  ],
  template: `
    <ng-container uiYearPicker ${pinned} (valueChange)="values.push($event.value)">
      <div uiYearPickerControl aria-label="Birth year">
        <div uiYearPickerInput></div>
        <button uiYearPickerTrigger></button>
      </div>
      <ng-template uiYearPickerPortal>
        <div uiYearPickerPositioner>
          <div uiYearPickerPopup>
            <div uiYearPickerCalendar></div>
          </div>
        </div>
      </ng-template>
    </ng-container>
  `,
})
class YearPickerExample {
  values: unknown[] = []
}

const monthCalendar = (attrs = '', content = '') =>
  renderTemplate(
    [MonthCalendar],
    `<div uiMonthCalendar ${pinned} aria-label="Billing month" ${attrs}>${content}</div>`,
  )

describe('MonthCalendar', () => {
  it('draws the header and the twelve months with their classes, the current one marked', async () => {
    await monthCalendar(`[class]="'mt-7'"`)
    expect(classes(slot('month-calendar')!)).toEqual(
      classesOf(cn(month.monthCalendarClassName, 'mt-7')),
    )
    expect(classes(slot('month-calendar-caption')!)).toEqual(
      classesOf(month.monthCalendarCaptionClassName),
    )
    expect(slot('month-calendar-heading')!.textContent).toBe('2026')
    expect(classes(slot('month-calendar-prev-button')!)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost' }), month.monthCalendarNavButtonClassName)),
    )
    expect(slot('month-calendar-month-grid')!.getAttribute('role')).toBe('grid')
    expect(document.querySelectorAll('[data-slot="month-calendar-cell"]')).toHaveLength(12)
    expect(document.querySelectorAll('[data-slot="month-calendar-grid-row"]')).toHaveLength(3)
    const current = cellOf('2026-11')
    expect(classes(current)).toEqual(classesOf(month.monthCalendarCellClassName))
    expect(current.hasAttribute('data-current')).toBe(true)
    const face = current.querySelector<HTMLElement>('[data-slot="month-calendar-month"]')!
    expect(face.textContent!.trim()).toBe('Nov')
    expect(classes(face)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost' }), month.monthCalendarPeriodClassName)),
    )
    expect(slot('month-calendar-year-grid')).toBeNull()
  })

  it('reports a pressed month and fills its face', async () => {
    const { component } = await render(MonthPressed)
    expect((component as MonthPressed).values).toEqual([])
    await press(cellOf('2026-03'))
    expect((component as MonthPressed).values).toEqual(['2026-03'])
    expect(cellOf('2026-03').getAttribute('aria-selected')).toBe('true')
    expect(cellOf('2026-03').firstElementChild!.hasAttribute('data-selected')).toBe(true)
  })

  it('switches to the year grid from the ViewTrigger and back from a pressed year', async () => {
    await monthCalendar()
    const trigger = slot('month-calendar-view-trigger')!
    expect(classes(trigger)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          month.monthCalendarViewTriggerClassName,
        ),
      ),
    )
    expect(trigger.getAttribute('aria-label')).toBe('2026, choose year')
    expect(trigger.querySelector('svg path')!.getAttribute('d')).toBe('m6 9 6 6 6-6')
    await press(trigger)
    expect(slot('month-calendar')!.getAttribute('data-view')).toBe('year')
    expect(slot('month-calendar-month-grid')).toBeNull()
    expect(classes(slot('month-calendar-year-grid')!)).toEqual(
      classesOf(month.monthCalendarGridClassName),
    )
    expect(
      cellOf('2027').querySelector('[data-slot="month-calendar-year"]')!.textContent!.trim(),
    ).toBe('2027')
    await press(cellOf('2027'))
    expect(slot('month-calendar')!.getAttribute('data-view')).toBe('month')
    expect(slot('month-calendar-heading')!.textContent).toBe('2027')
  })

  it('lets content replace the header and the grids', async () => {
    await monthCalendar('', '<span data-slot="own">own</span>')
    expect(slot('own')).not.toBeNull()
    expect(slot('month-calendar-month-grid')).toBeNull()
  })
})

describe('MonthRangeCalendar', () => {
  it('draws the month calendar on the range Root and reports the pair', async () => {
    const { component } = await render(MonthRangePressed)
    expect(classes(slot('month-range-calendar')!)).toEqual(classesOf(month.monthCalendarClassName))
    expect(slot('month-calendar-month-grid')).not.toBeNull()
    await press(cellOf('2026-03'))
    await press(cellOf('2026-06'))
    expect((component as MonthRangePressed).values.at(-1)).toEqual({
      start: '2026-03',
      end: '2026-06',
    })
    expect(cellOf('2026-04').hasAttribute('data-in-range')).toBe(true)
  })
})

describe('YearCalendar', () => {
  it('draws a page of years with their classes and reports a pressed year', async () => {
    const { component } = await render(YearPressed)
    expect(classes(slot('year-calendar')!)).toEqual(classesOf(year.yearCalendarClassName))
    expect(classes(slot('year-calendar-heading')!)).toEqual(
      classesOf(year.yearCalendarHeadingClassName),
    )
    expect(slot('year-calendar-heading')!.textContent).toMatch(/^\d{4}\D+\d{4}$/)
    expect(document.querySelectorAll('[data-slot="year-calendar-cell"]')).toHaveLength(12)
    const current = cellOf('2026')
    expect(classes(current)).toEqual(classesOf(year.yearCalendarCellClassName))
    expect(current.hasAttribute('data-current')).toBe(true)
    expect(classes(current.firstElementChild as HTMLElement)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost' }), year.yearCalendarYearClassName)),
    )
    expect(slot('year-calendar-view-trigger')).toBeNull()
    await press(cellOf('2028'))
    expect((component as YearPressed).values).toEqual(['2028'])
  })
})

describe('YearRangeCalendar', () => {
  it('draws the year calendar on the range Root', async () => {
    await renderTemplate(
      [YearRangeCalendar],
      `<div uiYearRangeCalendar ${pinned} aria-label="Seasons"></div>`,
    )
    expect(classes(slot('year-range-calendar')!)).toEqual(classesOf(year.yearCalendarClassName))
    expect(document.querySelectorAll('[data-slot="year-calendar-cell"]')).toHaveLength(12)
  })
})

describe('MonthField', () => {
  it('draws the field box with the month and year segments', async () => {
    await renderTemplate(
      [MonthField, MonthFieldInput],
      `<div uiMonthField ${pinned} aria-label="Expiry"><div uiMonthFieldInput></div></div>`,
    )
    expect(classes(slot('month-field')!)).toEqual(classesOf(monthField.monthFieldClassName))
    expect(segmentTypes('month-field-segment')).toEqual(['month', 'literal', 'year'])
    expect(classes(slot('month-field-segment')!)).toEqual(
      classesOf(monthField.monthFieldSegmentClassName),
    )
  })
})

describe('YearField', () => {
  it('draws the field box with one year segment', async () => {
    await renderTemplate(
      [YearField, YearFieldInput],
      `<div uiYearField ${pinned} aria-label="Birth year"><div uiYearFieldInput></div></div>`,
    )
    expect(classes(slot('year-field')!)).toEqual(classesOf(yearField.yearFieldClassName))
    expect(segmentTypes('year-field-segment')).toEqual(['year'])
    expect(classes(slot('year-field-segment')!)).toEqual(
      classesOf(yearField.yearFieldSegmentClassName),
    )
  })
})

describe('MonthPicker', () => {
  it('opens the month calendar in a popover and sets the pressed month', async () => {
    const { component } = await render(MonthPickerExample)
    expect(classes(slot('month-picker-control')!)).toEqual(
      classesOf(monthPicker.monthPickerControlClassName),
    )
    expect(segmentTypes('month-picker-segment')).toEqual(['month', 'literal', 'year'])
    expect(classes(slot('month-picker-trigger')!)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          monthPicker.monthPickerTriggerClassName,
        ),
      ),
    )
    await press(slot('month-picker-trigger')!)
    expect(classes(slot('month-picker-popup')!)).toEqual(
      classesOf(cn(popoverContentClassName, monthPicker.monthPickerPopupClassName)),
    )
    expect(classes(slot('month-picker-calendar')!)).toEqual(classesOf(month.monthCalendarClassName))
    expect(slot('month-calendar-heading')!.textContent).toBe('2026')
    await press(cellOf('2026-03'))
    expect((component as MonthPickerExample).values).toEqual(['2026-03'])
    expect(slot('month-picker-popup')).toBeNull()
  })
})

describe('MonthRangePicker', () => {
  it('draws two inputs and the separator in the control', async () => {
    await renderTemplate(
      [MonthRangePicker, MonthRangePickerControl, MonthRangePickerInput, MonthRangePickerSeparator],
      `
        <ng-container uiMonthRangePicker ${pinned}>
          <div uiMonthRangePickerControl aria-label="Reporting period">
            <div uiMonthRangePickerInput type="start"></div>
            <span uiMonthRangePickerSeparator>–</span>
            <div uiMonthRangePickerInput type="end"></div>
          </div>
        </ng-container>
      `,
    )
    expect(classes(slot('month-range-picker-control')!)).toEqual(
      classesOf(
        cn(
          monthPicker.monthPickerControlClassName,
          monthRangePicker.monthRangePickerControlClassName,
        ),
      ),
    )
    expect(document.querySelectorAll('[data-slot="month-range-picker-input"]')).toHaveLength(2)
    expect(classes(slot('month-range-picker-separator')!)).toEqual(
      classesOf(monthRangePicker.monthRangePickerSeparatorClassName),
    )
  })
})

describe('YearPicker', () => {
  it('opens the year calendar in a popover and sets the pressed year', async () => {
    const { component } = await render(YearPickerExample)
    expect(classes(slot('year-picker-control')!)).toEqual(
      classesOf(yearPicker.yearPickerControlClassName),
    )
    expect(segmentTypes('year-picker-segment')).toEqual(['year'])
    await press(slot('year-picker-trigger')!)
    expect(classes(slot('year-picker-calendar')!)).toEqual(classesOf(year.yearCalendarClassName))
    await press(cellOf('2024'))
    expect((component as YearPickerExample).values).toEqual(['2024'])
    expect(slot('year-picker-popup')).toBeNull()
  })
})

describe('YearRangePicker', () => {
  it('draws two year inputs and the separator in the control', async () => {
    await renderTemplate(
      [YearRangePicker, YearRangePickerControl, YearRangePickerInput, YearRangePickerSeparator],
      `
        <ng-container uiYearRangePicker ${pinned}>
          <div uiYearRangePickerControl aria-label="Seasons">
            <div uiYearRangePickerInput type="start"></div>
            <span uiYearRangePickerSeparator>–</span>
            <div uiYearRangePickerInput type="end"></div>
          </div>
        </ng-container>
      `,
    )
    expect(classes(slot('year-range-picker-control')!)).toEqual(
      classesOf(
        cn(yearPicker.yearPickerControlClassName, yearRangePicker.yearRangePickerControlClassName),
      ),
    )
    expect(segmentTypes('year-range-picker-segment')).toEqual(['year', 'year'])
    expect(classes(slot('year-range-picker-separator')!)).toEqual(
      classesOf(yearRangePicker.yearRangePickerSeparatorClassName),
    )
  })
})
