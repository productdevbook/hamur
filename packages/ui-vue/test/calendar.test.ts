import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { Calendar } from '../src/calendar'
import { RangeCalendar } from '../src/range-calendar'
import { render, screen } from './upstream/helpers'

function grid(C: typeof Calendar, offset = 0) {
  return h(C.Grid, { offset }, (data: any) =>
    h(C.GridBody, null, () =>
      data.weeks.map((week: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          week.map((day: any) => h(C.Cell, { key: day.date, date: day.date }, () => h(C.Day))),
        ),
      ),
    ),
  )
}

const cell = (name: RegExp) => screen.getByRole('gridcell', { name })

describe('Calendar (Vue)', () => {
  it('supports v-model:value and v-model:visibleMonth', async () => {
    const value = ref<string | null>(null)
    const month = ref('2026-11')
    const { user } = await render(() =>
      h(
        Calendar.Root,
        {
          'aria-label': 'Date',
          today: '2026-11-07',
          value: value.value,
          'onUpdate:value': (next: string | null) => {
            value.value = next
          },
          visibleMonth: month.value,
          'onUpdate:visibleMonth': (next: string) => {
            month.value = next
          },
        },
        () => [h(Calendar.Heading), h(Calendar.NextButton), grid(Calendar)],
      ),
    )
    await user.click(cell(/November 12, 2026/))
    expect(value.value).toBe('2026-11-12')
    expect(cell(/November 12, 2026/)).toHaveAttribute('aria-selected', 'true')
    expect(cell(/November 12, 2026/).querySelector('span')).toHaveAttribute('data-selected')

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(month.value).toBe('2026-12')
    expect(screen.getByRole('heading')).toHaveTextContent('December 2026')
  })

  it('does not change the month when onVisibleMonthChange cancels', async () => {
    const onVisibleMonthChange = vi.fn((_month: string, details: any) => details.cancel())
    const { user } = await render(() =>
      h(Calendar.Root, { 'aria-label': 'Date', today: '2026-11-07', onVisibleMonthChange }, () => [
        h(Calendar.Heading),
        h(Calendar.NextButton),
        grid(Calendar),
      ]),
    )
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('heading')).toHaveTextContent('November 2026')
  })

  it('submits one hidden input per date with multiple', async () => {
    await render(() =>
      h(
        Calendar.Root,
        {
          'aria-label': 'Dates',
          today: '2026-11-07',
          multiple: true,
          name: 'days',
          defaultValue: ['2026-11-03', '2026-11-01'],
        },
        () => grid(Calendar),
      ),
    )
    const inputs = [...document.querySelectorAll<HTMLInputElement>('input[name="days"]')]
    expect(inputs.map((input) => input.value)).toEqual(['2026-11-01', '2026-11-03'])
  })

  it('hides the outside days that the next visible month shows', async () => {
    await render(() =>
      h(Calendar.Root, { 'aria-label': 'Date', today: '2026-11-07', visibleMonths: 2 }, () => [
        h(Calendar.Heading, { offset: 0 }),
        h(Calendar.Heading, { offset: 1 }),
        grid(Calendar, 0),
        grid(Calendar, 1),
      ]),
    )
    const grids = screen.getAllByRole('grid')
    expect(grids[1]).toHaveAccessibleName('December 2026')
    // December 1 is an outside day of November's last week and shown once, in December.
    const duplicates = document.querySelectorAll('[data-value="2026-12-01"]')
    expect(duplicates).toHaveLength(2)
    expect(duplicates[0]).toHaveAttribute('aria-hidden', 'true')
    expect(duplicates[0].querySelector('span')).toBe(null)
    expect(screen.getAllByRole('gridcell', { name: /December 1, 2026/ })).toHaveLength(1)
  })
})

describe('RangeCalendar (Vue)', () => {
  it('previews, commits once and announces the range', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(() =>
      h(
        RangeCalendar.Root,
        { 'aria-label': 'Stay', today: '2026-11-07', name: 'stay', onValueChange },
        () => grid(RangeCalendar),
      ),
    )
    await user.click(cell(/November 10, 2026/))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).not.toBe('')

    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(cell(/November 12, 2026/)).toHaveFocus()
    expect(cell(/November 11, 2026/)).toHaveAttribute('data-preview')
    expect(cell(/November 12, 2026/)).toHaveAttribute('data-preview-end')

    await user.keyboard('{Enter}')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-12' })
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(cell(/November 11, 2026/)).toHaveAttribute('data-in-range')
    expect(document.querySelector<HTMLInputElement>('input[name="stay-start"]')!.value).toBe(
      '2026-11-10',
    )
    expect(document.querySelector<HTMLInputElement>('input[name="stay-end"]')!.value).toBe(
      '2026-11-12',
    )
  })

  it('cancels the pending range with Escape', async () => {
    const { user } = await render(() =>
      h(RangeCalendar.Root, { 'aria-label': 'Stay', today: '2026-11-07' }, () =>
        grid(RangeCalendar),
      ),
    )
    await user.click(cell(/November 10, 2026/))
    await user.keyboard('{ArrowRight}')
    expect(cell(/November 11, 2026/)).toHaveAttribute('data-preview')
    await user.keyboard('{Escape}')
    expect(cell(/November 11, 2026/)).not.toHaveAttribute('data-preview')
  })
})
