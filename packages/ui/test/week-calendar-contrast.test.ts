import { describe, expect, it } from 'vitest'
import {
  weekCalendarCellClassName,
  weekCalendarClassName,
  weekCalendarRowClassName,
  weekCalendarWeekNumberClassName,
} from '../styles/week-calendar.ts'
import { contrast, oklch, over, themeCases, themeTokens, utility } from './contrast.ts'

function grounds(values: Record<string, string>) {
  const color = (classes: string, prefix: string, below: [number, number, number]) => {
    const { token, opacity } = utility(classes, prefix)
    return over(oklch(values[token]), opacity, below)
  }
  const page = color(weekCalendarClassName, 'bg-', [1, 1, 1])
  const row = color(weekCalendarRowClassName, 'data-selected:bg-', page)
  return { page, row, color }
}

describe('week calendar contrast', () => {
  it.each(themeCases)(
    "$theme $mode: the selected row's day numbers have 4.5:1 against its fill",
    ({ theme, mode }) => {
      const { row, color } = grounds(themeTokens(theme, mode))
      const text = color(weekCalendarRowClassName, 'data-selected:text-', row)
      expect(contrast(text, row)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(themeCases)(
    "$theme $mode: the selected row's outside days have 4.5:1 against its fill",
    ({ theme, mode }) => {
      const { row, color } = grounds(themeTokens(theme, mode))
      const text = color(weekCalendarCellClassName, 'data-outside-month:data-selected:text-', row)
      expect(contrast(text, row)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it.each(themeCases)(
    "$theme $mode: the current week's bar has 3:1 against the calendar and the selected row",
    ({ theme, mode }) => {
      const { page, row, color } = grounds(themeTokens(theme, mode))
      const bar = color(
        weekCalendarWeekNumberClassName,
        'data-current:not-data-selected:after:bg-',
        page,
      )
      const barOnRow = color(
        weekCalendarWeekNumberClassName,
        'data-current:data-selected:after:bg-',
        row,
      )
      expect(contrast(bar, page)).toBeGreaterThanOrEqual(3)
      expect(contrast(barOnRow, row)).toBeGreaterThanOrEqual(3)
    },
  )
})
