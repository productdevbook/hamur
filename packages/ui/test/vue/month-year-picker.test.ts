import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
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
import { MonthCalendar } from '../../vue/month-calendar'
import { MonthField, MonthFieldInput } from '../../vue/month-field'
import {
  MonthPicker,
  MonthPickerCalendar,
  MonthPickerControl,
  MonthPickerInput,
  MonthPickerPopup,
  MonthPickerPortal,
  MonthPickerPositioner,
  MonthPickerTrigger,
} from '../../vue/month-picker'
import { MonthRangeCalendar } from '../../vue/month-range-calendar'
import {
  MonthRangePicker,
  MonthRangePickerControl,
  MonthRangePickerInput,
  MonthRangePickerSeparator,
} from '../../vue/month-range-picker'
import { YearCalendar } from '../../vue/year-calendar'
import { YearField, YearFieldInput } from '../../vue/year-field'
import {
  YearPicker,
  YearPickerCalendar,
  YearPickerControl,
  YearPickerInput,
  YearPickerPopup,
  YearPickerPortal,
  YearPickerPositioner,
  YearPickerTrigger,
} from '../../vue/year-picker'
import { YearRangeCalendar } from '../../vue/year-range-calendar'
import {
  YearRangePicker,
  YearRangePickerControl,
  YearRangePickerInput,
  YearRangePickerSeparator,
} from '../../vue/year-range-picker'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const pinned = { today: '2026-11-07', locale: 'en-US' }

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))
const cellOf = (value: string) => document.querySelector<HTMLElement>(`[data-value="${value}"]`)!
const segmentTypes = (name: string) =>
  [...document.querySelectorAll(`[data-slot="${name}"]`)].map((s) => s.getAttribute('data-type'))

describe('MonthCalendar', () => {
  it('draws the header and the twelve months with their classes, the current one marked', async () => {
    await render(() =>
      h(MonthCalendar, { ...pinned, 'aria-label': 'Billing month', class: 'mt-7' }),
    )
    expect(slot('month-calendar')!.getAttribute('class')).toBe(
      cn(month.monthCalendarClassName, 'mt-7'),
    )
    expect(slot('month-calendar-caption')!.getAttribute('class')).toBe(
      month.monthCalendarCaptionClassName,
    )
    expect(slot('month-calendar-heading')!.textContent).toBe('2026')
    expect(slot('month-calendar-prev-button')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost' }), month.monthCalendarNavButtonClassName),
    )
    expect(slot('month-calendar-month-grid')!.getAttribute('role')).toBe('grid')
    expect(document.querySelectorAll('[data-slot="month-calendar-cell"]')).toHaveLength(12)
    expect(document.querySelectorAll('[data-slot="month-calendar-grid-row"]')).toHaveLength(3)
    const current = cellOf('2026-11')
    expect(current.getAttribute('class')).toBe(month.monthCalendarCellClassName)
    expect(current.hasAttribute('data-current')).toBe(true)
    const face = current.querySelector<HTMLElement>('[data-slot="month-calendar-month"]')!
    expect(face.textContent).toBe('Nov')
    expect(face.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost' }), month.monthCalendarPeriodClassName),
    )
    expect(slot('month-calendar-year-grid')).toBeNull()
  })

  it('reports a pressed month and fills its face', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(MonthCalendar, { ...pinned, 'aria-label': 'Billing month', onValueChange }),
    )
    cellOf('2026-03').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-03')
    expect(cellOf('2026-03').getAttribute('aria-selected')).toBe('true')
    expect(cellOf('2026-03').firstElementChild!.hasAttribute('data-selected')).toBe(true)
  })

  it('switches to the year grid from the ViewTrigger and back from a pressed year', async () => {
    await render(() => h(MonthCalendar, { ...pinned, 'aria-label': 'Billing month' }))
    const trigger = slot('month-calendar-view-trigger')!
    expect(trigger.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        month.monthCalendarViewTriggerClassName,
      ),
    )
    expect(trigger.getAttribute('aria-label')).toBe('2026, choose year')
    expect(trigger.querySelector('svg path')!.getAttribute('d')).toBe('m6 9 6 6 6-6')
    trigger.click()
    await settle()
    expect(slot('month-calendar')!.getAttribute('data-view')).toBe('year')
    expect(slot('month-calendar-month-grid')).toBeNull()
    expect(slot('month-calendar-year-grid')!.getAttribute('class')).toBe(
      month.monthCalendarGridClassName,
    )
    expect(cellOf('2027').querySelector('[data-slot="month-calendar-year"]')!.textContent).toBe(
      '2027',
    )
    cellOf('2027').click()
    await settle()
    expect(slot('month-calendar')!.getAttribute('data-view')).toBe('month')
    expect(slot('month-calendar-heading')!.textContent).toBe('2027')
  })

  it('lets the default slot replace the content', async () => {
    await render(() =>
      h(MonthCalendar, { ...pinned, 'aria-label': 'Billing month' }, () =>
        h('span', { 'data-slot': 'own' }, 'own'),
      ),
    )
    expect(slot('own')).not.toBeNull()
    expect(slot('month-calendar-month-grid')).toBeNull()
  })
})

describe('MonthRangeCalendar', () => {
  it('draws the month calendar on the range Root and reports the pair', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(MonthRangeCalendar, { ...pinned, 'aria-label': 'Reporting period', onValueChange }),
    )
    expect(slot('month-range-calendar')!.getAttribute('class')).toBe(month.monthCalendarClassName)
    expect(slot('month-calendar-month-grid')).not.toBeNull()
    cellOf('2026-03').click()
    await settle()
    cellOf('2026-06').click()
    await settle()
    expect(onValueChange.mock.lastCall![0]).toEqual({ start: '2026-03', end: '2026-06' })
    expect(cellOf('2026-04').hasAttribute('data-in-range')).toBe(true)
  })
})

describe('YearCalendar', () => {
  it('draws a page of years with their classes and reports a pressed year', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(YearCalendar, { ...pinned, 'aria-label': 'Graduation year', onValueChange }),
    )
    expect(slot('year-calendar')!.getAttribute('class')).toBe(year.yearCalendarClassName)
    expect(slot('year-calendar-heading')!.getAttribute('class')).toBe(
      year.yearCalendarHeadingClassName,
    )
    expect(slot('year-calendar-heading')!.textContent).toMatch(/^\d{4}\D+\d{4}$/)
    expect(document.querySelectorAll('[data-slot="year-calendar-cell"]')).toHaveLength(12)
    const current = cellOf('2026')
    expect(current.getAttribute('class')).toBe(year.yearCalendarCellClassName)
    expect(current.hasAttribute('data-current')).toBe(true)
    expect(current.firstElementChild!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost' }), year.yearCalendarYearClassName),
    )
    expect(slot('year-calendar-view-trigger')).toBeNull()
    cellOf('2028').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('2028')
  })
})

describe('YearRangeCalendar', () => {
  it('draws the year calendar on the range Root', async () => {
    await render(() => h(YearRangeCalendar, { ...pinned, 'aria-label': 'Seasons' }))
    expect(slot('year-range-calendar')!.getAttribute('class')).toBe(year.yearCalendarClassName)
    expect(document.querySelectorAll('[data-slot="year-calendar-cell"]')).toHaveLength(12)
  })
})

describe('MonthField', () => {
  it('draws the field box with the month and year segments', async () => {
    await render(() =>
      h(MonthField, { ...pinned, 'aria-label': 'Expiry' }, () => h(MonthFieldInput)),
    )
    expect(slot('month-field')!.getAttribute('class')).toBe(monthField.monthFieldClassName)
    expect(segmentTypes('month-field-segment')).toEqual(['month', 'literal', 'year'])
    expect(slot('month-field-segment')!.getAttribute('class')).toBe(
      monthField.monthFieldSegmentClassName,
    )
  })
})

describe('YearField', () => {
  it('draws the field box with one year segment', async () => {
    await render(() =>
      h(YearField, { ...pinned, 'aria-label': 'Birth year' }, () => h(YearFieldInput)),
    )
    expect(slot('year-field')!.getAttribute('class')).toBe(yearField.yearFieldClassName)
    expect(segmentTypes('year-field-segment')).toEqual(['year'])
    expect(slot('year-field-segment')!.getAttribute('class')).toBe(
      yearField.yearFieldSegmentClassName,
    )
  })
})

describe('MonthPicker', () => {
  it('opens the month calendar in a popover and sets the pressed month', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(MonthPicker, { ...pinned, onValueChange }, () => [
        h(MonthPickerControl, { 'aria-label': 'Billing month' }, () => [
          h(MonthPickerInput),
          h(MonthPickerTrigger),
        ]),
        h(MonthPickerPortal, null, () =>
          h(MonthPickerPositioner, null, () =>
            h(MonthPickerPopup, null, () => h(MonthPickerCalendar)),
          ),
        ),
      ]),
    )
    expect(slot('month-picker-control')!.getAttribute('class')).toBe(
      monthPicker.monthPickerControlClassName,
    )
    expect(segmentTypes('month-picker-segment')).toEqual(['month', 'literal', 'year'])
    expect(slot('month-picker-trigger')!.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        monthPicker.monthPickerTriggerClassName,
      ),
    )
    slot('month-picker-trigger')!.click()
    await settle()
    expect(slot('month-picker-popup')!.getAttribute('class')).toBe(
      cn(popoverContentClassName, monthPicker.monthPickerPopupClassName),
    )
    expect(slot('month-picker-calendar')!.getAttribute('class')).toBe(month.monthCalendarClassName)
    expect(slot('month-calendar-heading')!.textContent).toBe('2026')
    cellOf('2026-03').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-03')
    expect(slot('month-picker-popup')).toBeNull()
  })
})

describe('MonthRangePicker', () => {
  it('draws two inputs and the separator in the control', async () => {
    await render(() =>
      h(MonthRangePicker, pinned, () =>
        h(MonthRangePickerControl, { 'aria-label': 'Reporting period' }, () => [
          h(MonthRangePickerInput, { type: 'start' }),
          h(MonthRangePickerSeparator, null, () => '–'),
          h(MonthRangePickerInput, { type: 'end' }),
        ]),
      ),
    )
    expect(slot('month-range-picker-control')!.getAttribute('class')).toBe(
      cn(
        monthPicker.monthPickerControlClassName,
        monthRangePicker.monthRangePickerControlClassName,
      ),
    )
    expect(document.querySelectorAll('[data-slot="month-range-picker-input"]')).toHaveLength(2)
    expect(slot('month-range-picker-separator')!.getAttribute('class')).toBe(
      monthRangePicker.monthRangePickerSeparatorClassName,
    )
  })
})

describe('YearPicker', () => {
  it('opens the year calendar in a popover and sets the pressed year', async () => {
    const onValueChange = vi.fn()
    await render(() =>
      h(YearPicker, { ...pinned, onValueChange }, () => [
        h(YearPickerControl, { 'aria-label': 'Birth year' }, () => [
          h(YearPickerInput),
          h(YearPickerTrigger),
        ]),
        h(YearPickerPortal, null, () =>
          h(YearPickerPositioner, null, () =>
            h(YearPickerPopup, null, () => h(YearPickerCalendar)),
          ),
        ),
      ]),
    )
    expect(slot('year-picker-control')!.getAttribute('class')).toBe(
      yearPicker.yearPickerControlClassName,
    )
    expect(segmentTypes('year-picker-segment')).toEqual(['year'])
    slot('year-picker-trigger')!.click()
    await settle()
    expect(slot('year-picker-calendar')!.getAttribute('class')).toBe(year.yearCalendarClassName)
    cellOf('2024').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('2024')
    expect(slot('year-picker-popup')).toBeNull()
  })
})

describe('YearRangePicker', () => {
  it('draws two year inputs and the separator in the control', async () => {
    await render(() =>
      h(YearRangePicker, pinned, () =>
        h(YearRangePickerControl, { 'aria-label': 'Seasons' }, () => [
          h(YearRangePickerInput, { type: 'start' }),
          h(YearRangePickerSeparator, null, () => '–'),
          h(YearRangePickerInput, { type: 'end' }),
        ]),
      ),
    )
    expect(slot('year-range-picker-control')!.getAttribute('class')).toBe(
      cn(yearPicker.yearPickerControlClassName, yearRangePicker.yearRangePickerControlClassName),
    )
    expect(segmentTypes('year-range-picker-segment')).toEqual(['year', 'year'])
    expect(slot('year-range-picker-separator')!.getAttribute('class')).toBe(
      yearRangePicker.yearRangePickerSeparatorClassName,
    )
  })
})
