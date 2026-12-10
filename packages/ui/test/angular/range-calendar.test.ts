// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { RangeCalendar } from '../../angular/range-calendar/range-calendar.ts'
import * as styles from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const pinned = `today="2026-11-07" locale="en-US" aria-label="Stay"`

@Component({
  imports: [RangeCalendar],
  template: `
    <div
      uiRangeCalendar
      ${pinned}
      [defaultValue]="{ start: '2026-11-10', end: '2026-11-13' }"
      (valueChange)="values.push($event.value)"
    ></div>
  `,
})
class Stay {
  values: unknown[] = []
}

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

describe('RangeCalendar', () => {
  it('renders the calendar classes on the range root with class last', async () => {
    await renderTemplate([RangeCalendar], `<div uiRangeCalendar ${pinned} [class]="'mt-7'"></div>`)
    expect(classes(slot('range-calendar')!)).toEqual(
      classesOf(cn(styles.calendarClassName, 'mt-7')),
    )
    expect(slot('calendar-grid')).not.toBeNull()
    expect(slot('calendar-day')).not.toBeNull()
  })

  it('draws the view trigger only with views', async () => {
    await renderTemplate([RangeCalendar], `<div uiRangeCalendar ${pinned}></div>`)
    expect(slot('calendar-view-trigger')).toBeNull()
    unmountAll()
    await renderTemplate(
      [RangeCalendar],
      `<div uiRangeCalendar ${pinned} [views]="['day', 'month']"></div>`,
    )
    slot('calendar-view-trigger')!.click()
    await flush()
    expect(slot('calendar-month-grid')).not.toBeNull()
  })

  it('marks the ends and the days between, and reports the range on the second press', async () => {
    const { component } = await render(Stay)
    expect(cellOf('2026-11-10').hasAttribute('data-range-start')).toBe(true)
    expect(cellOf('2026-11-13').hasAttribute('data-range-end')).toBe(true)
    expect(cellOf('2026-11-11').hasAttribute('data-in-range')).toBe(true)
    expect(cellOf('2026-11-11').hasAttribute('data-range-start')).toBe(false)
    expect(cellOf('2026-11-10').hasAttribute('data-in-range')).toBe(false)
    cellOf('2026-11-18').click()
    await flush()
    expect(component.values).toEqual([])
    cellOf('2026-11-20').click()
    await flush()
    expect(component.values).toEqual([{ start: '2026-11-18', end: '2026-11-20' }])
  })

  it('fills the ends and the band between them from the cell and day classes', () => {
    expect(styles.calendarCellClassName).toContain('data-in-range:rounded-none')
    expect(styles.calendarDayClassName).toContain('data-in-range:bg-muted')
  })
})
