import { afterEach, describe, expect, it, vi } from 'vitest'
import { RangeCalendar } from '../../solid/range-calendar.tsx'
import * as styles from '../../styles/calendar.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

const pinned = { today: '2026-11-07', locale: 'en-US', 'aria-label': 'Stay' } as const

const cellOf = (date: string) => document.querySelector<HTMLElement>(`[data-value="${date}"]`)!

describe('RangeCalendar', () => {
  it('renders the calendar classes on the range root with className last', async () => {
    await render(() => <RangeCalendar {...pinned} class="mt-7" />)
    expect(slot('range-calendar')!.getAttribute('class')).toBe(cn(styles.calendarClassName, 'mt-7'))
    expect(slot('calendar-grid')).not.toBeNull()
    expect(slot('calendar-day')).not.toBeNull()
  })

  it('draws the view trigger only with views', async () => {
    await render(() => <RangeCalendar {...pinned} />)
    expect(slot('calendar-view-trigger')).toBeNull()
    await cleanup()
    await render(() => <RangeCalendar {...pinned} views={['day', 'month']} />)
    await interact(() => slot('calendar-view-trigger')!.click())
    expect(slot('calendar-month-grid')).not.toBeNull()
  })

  it('marks the ends and the days between, and reports the range on the second press', async () => {
    const onValueChange = vi.fn()
    await render(() => (
      <RangeCalendar
        {...pinned}
        defaultValue={{ start: '2026-11-10', end: '2026-11-13' }}
        onValueChange={onValueChange}
      />
    ))
    expect(cellOf('2026-11-10').hasAttribute('data-range-start')).toBe(true)
    expect(cellOf('2026-11-13').hasAttribute('data-range-end')).toBe(true)
    expect(cellOf('2026-11-11').hasAttribute('data-in-range')).toBe(true)
    expect(cellOf('2026-11-11').hasAttribute('data-range-start')).toBe(false)
    expect(cellOf('2026-11-10').hasAttribute('data-in-range')).toBe(false)
    await interact(() => cellOf('2026-11-18').click())
    expect(onValueChange).not.toHaveBeenCalled()
    await interact(() => cellOf('2026-11-20').click())
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-18', end: '2026-11-20' })
  })

  it('fills the ends and the band between them from the cell and day classes', () => {
    expect(styles.calendarCellClassName).toContain('data-in-range:rounded-none')
    expect(styles.calendarDayClassName).toContain('data-in-range:bg-muted')
  })
})
