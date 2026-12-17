import { expect } from 'vitest'
import * as styles from '../styles/calendar-heatmap.ts'
import { cn } from '../styles/utils.ts'

const sorted = (value: string) => [...new Set(value.split(/\s+/).filter(Boolean))].toSorted()

export const classesOf = (element: Element | null | undefined) =>
  sorted(element?.getAttribute('class') ?? '')

export const expectedClass = (value: string) => sorted(value)

export function slot(name: string) {
  return document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!
}

export function all(name: string) {
  return [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]
}

export const props = {
  data: { '2026-03-08': 2, '2026-03-09': 8, '2026-03-10': 4 },
  today: '2026-03-10',
  start: '2026-03-01',
  end: '2026-03-14',
}

export const levels = [0, 1, 2, 3, 4]

const cell = (date: string) => document.querySelector<HTMLElement>(`[data-date="${date}"]`)!

export function expectCalendarHeatmap(extraClass: string) {
  const root = slot('calendar-heatmap')
  expect(classesOf(root)).toEqual(expectedClass(cn(styles.calendarHeatmapClassName, extraClass)))
  expect(root.getAttribute('data-orientation')).toBe('horizontal')
  expect(classesOf(slot('calendar-heatmap-viewport'))).toEqual(
    expectedClass(styles.calendarHeatmapViewportClassName),
  )
  const grid = slot('calendar-heatmap-grid')
  expect(grid.getAttribute('role')).toBe('grid')
  expect(classesOf(grid)).toEqual(expectedClass(styles.calendarHeatmapGridClassName))
  expect(classesOf(slot('calendar-heatmap-caption'))).toEqual(
    expectedClass(styles.calendarHeatmapCaptionClassName),
  )
  expect(classesOf(slot('calendar-heatmap-corner-cell'))).toEqual(
    expectedClass(styles.calendarHeatmapCornerCellClassName),
  )
  const month = slot('calendar-heatmap-month-header')
  expect(month.textContent).toBe('Mar')
  expect(classesOf(month)).toEqual(expectedClass(styles.calendarHeatmapMonthHeaderClassName))
  const weekdays = all('calendar-heatmap-weekday-header')
  expect(weekdays).toHaveLength(7)
  expect(classesOf(weekdays[0])).toEqual(
    expectedClass(styles.calendarHeatmapWeekdayHeaderClassName),
  )
}

export function expectCells() {
  const busiest = cell('2026-03-09')
  expect(busiest.getAttribute('data-slot')).toBe('calendar-heatmap-cell')
  expect(classesOf(busiest)).toEqual(expectedClass(styles.calendarHeatmapCellClassName))
  expect(busiest.getAttribute('data-level')).toBe('4')
  expect(busiest.style.getPropertyValue('--calendar-heatmap-level')).toBe('4')
  expect(busiest.getAttribute('aria-label')).toContain('8')
  expect(cell('2026-03-05').getAttribute('data-level')).toBe('0')
  expect(cell('2026-03-10').hasAttribute('data-today')).toBe(true)
  expect(cell('2026-03-09').hasAttribute('data-today')).toBe(false)
}

export function expectLegend() {
  expect(classesOf(slot('calendar-heatmap-legend'))).toEqual(
    expectedClass(styles.calendarHeatmapLegendClassName),
  )
  const items = all('calendar-heatmap-legend-item')
  expect(items.map((item) => item.getAttribute('data-level'))).toEqual(levels.map(String))
  expect(classesOf(items[0])).toEqual(expectedClass(styles.calendarHeatmapLegendItemClassName))
  const active = slot('calendar-heatmap-active-day')
  expect(classesOf(active)).toEqual(expectedClass(styles.calendarHeatmapActiveDayClassName))
  expect(active.getAttribute('aria-hidden')).toBe('true')
  expect(active.hasAttribute('data-empty')).toBe(true)
}

export async function expectSelect(interact: (action: () => void) => Promise<void>) {
  const day = cell('2026-03-09')
  expect(day.hasAttribute('data-selected')).toBe(false)
  await interact(() => day.click())
  expect(cell('2026-03-09').hasAttribute('data-selected')).toBe(true)
  expect(cell('2026-03-08').hasAttribute('data-selected')).toBe(false)
}
