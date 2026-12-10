// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { Calendar } from '../../angular/calendar/calendar.ts'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const pinned = `today="2026-11-07" locale="en-US" aria-label="Delivery date"`

@Component({
  imports: [Calendar],
  template: `<div uiCalendar ${pinned} (valueChange)="values.push($event.value)"></div>`,
})
class Pressed {
  values: unknown[] = []
}

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

const calendar = (attrs = '', content = '') =>
  renderTemplate([Calendar], `<div uiCalendar ${pinned} ${attrs}>${content}</div>`)

describe('Calendar', () => {
  it('renders the root, header, grid and cells with their classes and class last', async () => {
    await renderTemplate(
      [Calendar],
      `<div uiCalendar ${pinned} defaultValue="2026-11-12" [class]="'mt-7'"></div>`,
    )
    expect(classes(slot('calendar')!)).toEqual(classesOf(cn(styles.calendarClassName, 'mt-7')))
    expect(classes(slot('calendar-months')!)).toEqual(classesOf(styles.calendarMonthsClassName))
    expect(classes(slot('calendar-nav')!)).toEqual(classesOf(styles.calendarNavClassName))
    expect(slot('calendar-heading')!.tagName).toBe('H2')
    expect(slot('calendar-heading')!.textContent).toBe('November 2026')
    expect(classes(slot('calendar-heading')!)).toEqual(classesOf(styles.calendarHeadingClassName))
    expect(slot('calendar-grid')!.getAttribute('role')).toBe('grid')
    expect(classes(slot('calendar-grid')!)).toEqual(classesOf(styles.calendarGridClassName))
    expect(classes(slot('calendar-weekday')!)).toEqual(classesOf(styles.calendarWeekdayClassName))
    expect(classes(cellOf('2026-11-12'))).toEqual(classesOf(styles.calendarCellClassName))
  })

  it('draws each day with the ghost icon button classes and marks the selected one', async () => {
    await calendar('defaultValue="2026-11-12"')
    const cell = cellOf('2026-11-12')
    const day = cell.querySelector<HTMLElement>('[data-slot="calendar-day"]')!
    expect(classes(day)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon' }), styles.calendarDayClassName),
      ),
    )
    expect(cell.getAttribute('aria-selected')).toBe('true')
    expect(cell.hasAttribute('data-selected')).toBe(true)
    expect(day.hasAttribute('data-selected')).toBe(true)
    expect(cellOf('2026-11-13').hasAttribute('data-selected')).toBe(false)
    expect(cellOf('2026-11-07').hasAttribute('data-today')).toBe(true)
  })

  it('names the previous and next buttons, draws lucide chevrons and changes the month', async () => {
    await calendar()
    const prev = slot('calendar-prev-button')!
    const next = slot('calendar-next-button')!
    expect(classes(prev)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost' }), styles.calendarNavButtonClassName)),
    )
    expect(prev.getAttribute('aria-label')).toBe('Previous month')
    expect(classes(prev.querySelector('svg')!)).toEqual(classesOf(styles.calendarNavIconClassName))
    expect(next.querySelector('svg path')!.getAttribute('d')).toBe('m9 18 6-6-6-6')
    next.click()
    await flush()
    expect(slot('calendar-heading')!.textContent).toBe('December 2026')
  })

  it('reports the pressed day through valueChange', async () => {
    const { component } = await render(Pressed)
    expect((component as Pressed).values).toEqual([])
    cellOf('2026-11-18').click()
    await flush()
    expect((component as Pressed).values).toEqual(['2026-11-18'])
    expect(cellOf('2026-11-18').getAttribute('aria-selected')).toBe('true')
  })

  it('draws buttonVariant on the previous and next buttons', async () => {
    await calendar('buttonVariant="outline"')
    expect(classes(slot('calendar-prev-button')!)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'outline' }), styles.calendarNavButtonClassName)),
    )
  })

  it('draws one heading and grid per visible month', async () => {
    await calendar('[visibleMonths]="2"')
    expect(
      [...document.querySelectorAll('[data-slot="calendar-heading"]')].map((e) => e.textContent),
    ).toEqual(['November 2026', 'December 2026'])
    expect(document.querySelectorAll('[data-slot="calendar-grid"]')).toHaveLength(2)
  })

  it('leaves the days of the neighbouring months out with showOutsideDays off', async () => {
    await calendar()
    expect(cellOf('2026-12-01').querySelector('[data-slot="calendar-day"]')).not.toBeNull()
    unmountAll()
    await calendar('[showOutsideDays]="false"')
    const outside = cellOf('2026-12-01')
    expect(outside.classList).toContain('invisible')
    expect(outside.querySelector('[data-slot="calendar-day"]')).toBeNull()
    expect(cellOf('2026-11-03').querySelector('[data-slot="calendar-day"]')).not.toBeNull()
  })

  it('lets content replace the header and the grids', async () => {
    await calendar('', '<span data-slot="own">own</span>')
    expect(slot('own')).not.toBeNull()
    expect(slot('calendar-grid')).toBeNull()
  })

  it('draws no caption or view trigger without views', async () => {
    await calendar()
    expect(classes(slot('calendar-heading')!)).toEqual(classesOf(styles.calendarHeadingClassName))
    expect(slot('calendar-caption')).toBeNull()
    expect(slot('calendar-view-trigger')).toBeNull()
  })

  it('with views, draws the caption and trigger and moves through the month and year grids', async () => {
    await calendar(`[views]="['day', 'month', 'year']"`)
    expect(classes(slot('calendar-caption')!)).toEqual(classesOf(styles.calendarCaptionClassName))
    expect(classes(slot('calendar-heading')!)).toEqual(
      classesOf(styles.calendarCaptionHeadingClassName),
    )
    const trigger = slot('calendar-view-trigger')!
    expect(classes(trigger)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
          styles.calendarViewTriggerClassName,
        ),
      ),
    )
    expect(trigger.getAttribute('aria-label')).toBe('November 2026, choose month')
    expect(slot('calendar-month-grid')).toBeNull()
    trigger.click()
    await flush()
    expect(slot('calendar-grid')).toBeNull()
    expect(classes(slot('calendar-month-grid')!)).toEqual(classesOf(styles.calendarGridClassName))
    const march = cellOf('2026-03')
    expect(march.getAttribute('data-slot')).toBe('calendar-month-cell')
    expect(classes(march)).toEqual(classesOf(styles.calendarPeriodCellClassName))
    expect(classes(march.firstElementChild as HTMLElement)).toEqual(
      classesOf(cn(buttonVariants({ variant: 'ghost' }), styles.calendarPeriodClassName)),
    )
    slot('calendar-view-trigger')!.click()
    await flush()
    expect(slot('calendar-year-grid')).not.toBeNull()
    expect(cellOf('2026').getAttribute('data-slot')).toBe('calendar-year-cell')
    cellOf('2026').click()
    await flush()
    cellOf('2026-03').click()
    await flush()
    expect(slot('calendar-heading')!.textContent).toBe('March 2026')
    expect(slot('calendar-grid')).not.toBeNull()
  })

  it('keys the range band and the filled day on the data attributes the parts write', () => {
    expect(styles.calendarCellClassName).toContain('data-range-start:bg-muted')
    expect(styles.calendarCellClassName).toContain('data-range-end:bg-muted')
    expect(styles.calendarDayClassName).toContain('data-selected:not-data-in-range:bg-primary')
    expect(styles.calendarDayClassName).toContain('group-focus-visible/day:ring-[3px]')
  })
})
