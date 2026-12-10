import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { buttonVariants } from '../../styles/button.ts'
import * as styles from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { Calendar } from '../../vue/calendar'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

const pinned = { today: '2026-11-07', locale: 'en-US', 'aria-label': 'Delivery date' }

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!
const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

describe('Calendar', () => {
  it('renders the root, header, grid and cells with their classes and class last', async () => {
    await render(() => h(Calendar, { ...pinned, defaultValue: '2026-11-12', class: 'mt-7' }))
    expect(slot('calendar')!.getAttribute('class')).toBe(cn(styles.calendarClassName, 'mt-7'))
    expect(slot('calendar-months')!.getAttribute('class')).toBe(styles.calendarMonthsClassName)
    expect(slot('calendar-nav')!.getAttribute('class')).toBe(styles.calendarNavClassName)
    expect(slot('calendar-heading')!.tagName).toBe('H2')
    expect(slot('calendar-heading')!.textContent).toBe('November 2026')
    expect(slot('calendar-heading')!.getAttribute('class')).toBe(styles.calendarHeadingClassName)
    expect(slot('calendar-grid')!.getAttribute('role')).toBe('grid')
    expect(slot('calendar-grid')!.getAttribute('class')).toBe(styles.calendarGridClassName)
    expect(slot('calendar-weekday')!.getAttribute('class')).toBe(styles.calendarWeekdayClassName)
    expect(cellOf('2026-11-12').getAttribute('class')).toBe(styles.calendarCellClassName)
  })

  it('draws each day with the ghost icon button classes and marks the selected one', async () => {
    await render(() => h(Calendar, { ...pinned, defaultValue: '2026-11-12' }))
    const cell = cellOf('2026-11-12')
    const day = cell.querySelector<HTMLElement>('[data-slot="calendar-day"]')!
    expect(day.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon' }), styles.calendarDayClassName),
    )
    expect(day.textContent).toBe('12')
    expect(cell.getAttribute('aria-selected')).toBe('true')
    expect(cell.hasAttribute('data-selected')).toBe(true)
    expect(day.hasAttribute('data-selected')).toBe(true)
    expect(cellOf('2026-11-13').hasAttribute('data-selected')).toBe(false)
    expect(cellOf('2026-11-07').hasAttribute('data-today')).toBe(true)
  })

  it('names the previous and next buttons, draws lucide chevrons and changes the month', async () => {
    await render(() => h(Calendar, pinned))
    const prev = slot('calendar-prev-button')!
    const next = slot('calendar-next-button')!
    expect(prev.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost' }), styles.calendarNavButtonClassName),
    )
    expect(prev.getAttribute('aria-label')).toBe('Previous month')
    expect(prev.querySelector('svg')!.getAttribute('class')).toBe(styles.calendarNavIconClassName)
    expect(next.querySelector('svg path')!.getAttribute('d')).toBe('m9 18 6-6-6-6')
    next.click()
    await settle()
    expect(slot('calendar-heading')!.textContent).toBe('December 2026')
  })

  it('reports the pressed day through onValueChange', async () => {
    const onValueChange = vi.fn()
    await render(() => h(Calendar, { ...pinned, onValueChange }))
    cellOf('2026-11-18').click()
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-18')
    expect(cellOf('2026-11-18').getAttribute('aria-selected')).toBe('true')
  })

  it('draws buttonVariant on the previous and next buttons', async () => {
    await render(() => h(Calendar, { ...pinned, buttonVariant: 'outline' }))
    expect(slot('calendar-prev-button')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'outline' }), styles.calendarNavButtonClassName),
    )
  })

  it('draws one heading and grid per visible month', async () => {
    await render(() => h(Calendar, { ...pinned, visibleMonths: 2 }))
    expect(
      [...document.querySelectorAll('[data-slot="calendar-heading"]')].map((e) => e.textContent),
    ).toEqual(['November 2026', 'December 2026'])
    expect(document.querySelectorAll('[data-slot="calendar-grid"]')).toHaveLength(2)
  })

  it('leaves the days of the neighbouring months out with showOutsideDays off', async () => {
    await render(() => h(Calendar, pinned))
    expect(cellOf('2026-12-01').querySelector('[data-slot="calendar-day"]')).not.toBeNull()
    unmountAll()
    await render(() => h(Calendar, { ...pinned, showOutsideDays: false }))
    const outside = cellOf('2026-12-01')
    expect(outside.classList).toContain('invisible')
    expect(outside.querySelector('[data-slot="calendar-day"]')).toBeNull()
    expect(cellOf('2026-11-03').querySelector('[data-slot="calendar-day"]')).not.toBeNull()
  })

  it('lets the default slot replace the content', async () => {
    await render(() => h(Calendar, pinned, () => h('span', { 'data-slot': 'own' }, 'own')))
    expect(slot('own')).not.toBeNull()
    expect(slot('calendar-grid')).toBeNull()
  })

  it('draws no caption or view trigger without views', async () => {
    await render(() => h(Calendar, pinned))
    expect(slot('calendar-heading')!.getAttribute('class')).toBe(styles.calendarHeadingClassName)
    expect(slot('calendar-caption')).toBeNull()
    expect(slot('calendar-view-trigger')).toBeNull()
  })

  it('with views, draws the caption and trigger and moves through the month and year grids', async () => {
    await render(() => h(Calendar, { ...pinned, views: ['day', 'month', 'year'] }))
    expect(slot('calendar-caption')!.getAttribute('class')).toBe(styles.calendarCaptionClassName)
    expect(slot('calendar-heading')!.getAttribute('class')).toBe(
      styles.calendarCaptionHeadingClassName,
    )
    const trigger = slot('calendar-view-trigger')!
    expect(trigger.getAttribute('class')).toBe(
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-sm' }),
        styles.calendarViewTriggerClassName,
      ),
    )
    expect(trigger.getAttribute('aria-label')).toBe('November 2026, choose month')
    expect(slot('calendar-month-grid')).toBeNull()
    trigger.click()
    await settle()
    expect(slot('calendar-grid')).toBeNull()
    expect(slot('calendar-month-grid')!.getAttribute('class')).toBe(styles.calendarGridClassName)
    const march = cellOf('2026-03')
    expect(march.getAttribute('data-slot')).toBe('calendar-month-cell')
    expect(march.getAttribute('class')).toBe(styles.calendarPeriodCellClassName)
    expect(march.firstElementChild!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost' }), styles.calendarPeriodClassName),
    )
    slot('calendar-view-trigger')!.click()
    await settle()
    expect(slot('calendar-year-grid')).not.toBeNull()
    expect(cellOf('2026').getAttribute('data-slot')).toBe('calendar-year-cell')
    cellOf('2026').click()
    await settle()
    cellOf('2026-03').click()
    await settle()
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
