import { expect, vi } from 'vitest'
import { buttonVariants } from '../styles/button.ts'
import { cn } from '../styles/utils.ts'
import * as styles from '../styles/week-calendar.ts'

export const label = 'Reporting week'

export const locale = 'en-US'

export const today = '2026-11-11' as const

export const defaultValue = '2026-11-11' as const

export type WeekCalendarClassNames = Record<'root', string>

const sorted = (classes: string) => classes.split(' ').filter(Boolean).toSorted()

const classesOf = (element: Element) => sorted(element.getAttribute('class') ?? '')

function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

export function rowOf(start: string) {
  return document.querySelector<HTMLElement>(
    `[data-slot="week-calendar-row"][data-value="${start}"]`,
  )!
}

function cellOf(date: string) {
  return document.querySelector<HTMLElement>(
    `[data-slot="week-calendar-cell"][data-value="${date}"]`,
  )!
}

/**
 * The week calendar's default content with `2026-11-11` chosen in `en-US`: each part's classes
 * (as sets, since Angular writes them one by one), the Wk column, and the week of November 8 as
 * the selected and current row, numbered 46, with today's cell in it.
 */
export async function expectWeekCalendarContent() {
  const heading = slot('week-calendar-heading')
  await vi.waitFor(() => expect(heading.textContent).toBe('November 2026'))
  expect(heading.tagName).toBe('H2')
  expect(classesOf(heading)).toEqual(sorted(styles.weekCalendarHeadingClassName))
  expect(classesOf(slot('week-calendar-months'))).toEqual(
    sorted(styles.weekCalendarMonthsClassName),
  )
  expect(classesOf(slot('week-calendar-nav'))).toEqual(sorted(styles.weekCalendarNavClassName))
  expect(classesOf(slot('week-calendar-month'))).toEqual(sorted(styles.weekCalendarMonthClassName))

  const nav = sorted(
    cn(buttonVariants({ variant: 'ghost' }), styles.weekCalendarNavButtonClassName),
  )
  const prev = slot('week-calendar-prev-button')
  expect(classesOf(prev)).toEqual(nav)
  expect(prev.getAttribute('aria-label')).toBe('Previous month')
  expect(prev.querySelector('svg path')!.getAttribute('d')).toBe('m15 18-6-6 6-6')
  expect(classesOf(prev.querySelector('svg')!)).toEqual(sorted(styles.weekCalendarNavIconClassName))
  const next = slot('week-calendar-next-button')
  expect(classesOf(next)).toEqual(nav)
  expect(next.querySelector('svg path')!.getAttribute('d')).toBe('m9 18 6-6-6-6')

  const grid = slot('week-calendar-grid')
  expect(grid.getAttribute('role')).toBe('grid')
  expect(classesOf(grid)).toEqual(sorted(styles.weekCalendarGridClassName))
  expect(classesOf(grid.querySelector('thead tr')!)).toEqual(
    sorted(styles.weekCalendarWeekdaysClassName),
  )
  const wk = slot('week-calendar-week-number-header-cell')
  expect(wk.textContent).toBe('Wk')
  expect(wk.getAttribute('aria-label')).toBe('Week number')
  expect(classesOf(wk)).toEqual(sorted(styles.weekCalendarWeekNumberHeaderCellClassName))
  const weekdays = document.querySelectorAll('[data-slot="week-calendar-weekday"]')
  expect(weekdays).toHaveLength(7)
  expect(classesOf(weekdays[0])).toEqual(sorted(styles.weekCalendarWeekdayClassName))

  const row = rowOf('2026-11-08')
  expect(classesOf(row)).toEqual(sorted(styles.weekCalendarRowClassName))
  expect(row.getAttribute('aria-selected')).toBe('true')
  expect(row.hasAttribute('data-selected')).toBe(true)
  expect(row.hasAttribute('data-current')).toBe(true)
  expect(rowOf('2026-11-15').getAttribute('aria-selected')).toBe('false')
  const number = row.querySelector<HTMLElement>('[data-slot="week-calendar-week-number"]')!
  expect(number.textContent).toBe('46')
  expect(classesOf(number)).toEqual(sorted(styles.weekCalendarWeekNumberClassName))
  expect(number.hasAttribute('data-current')).toBe(true)
  const cell = cellOf('2026-11-11')
  expect(cell.parentElement).toBe(row)
  expect(classesOf(cell)).toEqual(sorted(styles.weekCalendarCellClassName))
  expect(cell.hasAttribute('data-today')).toBe(true)
  const day = cell.querySelector<HTMLElement>('[data-slot="week-calendar-day"]')!
  expect(day.textContent).toBe('11')
  expect(classesOf(day)).toEqual(sorted(styles.weekCalendarDayClassName))
  expect(cellOf('2026-12-01').hasAttribute('data-outside-month')).toBe(true)
}

/** The Root's classes, the app's label on it and the default content. */
export async function expectWeekCalendar(classNames: WeekCalendarClassNames) {
  const root = slot('week-calendar')
  expect(classesOf(root)).toEqual(sorted(classNames.root))
  expect(root.getAttribute('role')).toBe('group')
  expect(root.getAttribute('aria-label')).toBe(label)
  await expectWeekCalendarContent()
}

/** A press on the row of November 15 selects that week, moving `aria-selected` off week 46. */
export async function expectRowPressSelects(act: (action: () => void) => unknown = (a) => a()) {
  const row = rowOf('2026-11-15')
  expect(row.getAttribute('aria-selected')).toBe('false')
  await act(() => cellOf('2026-11-18').click())
  await vi.waitFor(() => expect(rowOf('2026-11-15').getAttribute('aria-selected')).toBe('true'))
  expect(rowOf('2026-11-08').getAttribute('aria-selected')).toBe('false')
  expect(
    rowOf('2026-11-15').querySelector('[data-slot="week-calendar-week-number"]')!.textContent,
  ).toBe('47')
}
