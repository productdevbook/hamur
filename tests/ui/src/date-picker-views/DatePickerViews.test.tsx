import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from '@base-ui/react/calendar'
import { DatePicker } from '@base-ui/react/date-picker'
import { DateRangePicker } from '@base-ui/react/date-range-picker'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  MonthCells,
  TODAY,
  YearCells,
  calls,
  cell,
  focusCell,
  fullDate,
  monthName,
  seg,
  status,
  viewTrigger,
} from '../neutral/calendarUnitSuite'
import { realWait } from '../neutral/timing'

const ported = (Calendar as Record<string, any> | undefined)?.ViewTrigger != null

function Days() {
  return (
    <Calendar.Grid data-testid="day-grid">
      {(grid: any) => (
        <Calendar.GridBody>
          {grid.weeks.map((week: any, index: number) => (
            <Calendar.GridRow key={index}>
              {week.map((entry: any) => (
                <Calendar.Cell key={entry.date} date={entry.date}>
                  <Calendar.Day />
                </Calendar.Cell>
              ))}
            </Calendar.GridRow>
          ))}
        </Calendar.GridBody>
      )}
    </Calendar.Grid>
  )
}

function Picker(props: { rootProps?: Record<string, any>; range?: boolean }) {
  const { rootProps = {}, range = false } = props
  const ns: any = range ? DateRangePicker : DatePicker
  return (
    <div>
      <ns.Root locale="en-US" today={TODAY} {...rootProps}>
        <ns.Control data-testid="control" aria-label="Birthday">
          {range ? (
            <>
              <ns.Input type="start" data-testid="start" />
              <ns.Separator>–</ns.Separator>
              <ns.Input type="end" data-testid="end" />
            </>
          ) : (
            <ns.Input data-testid="input" />
          )}
          <ns.Trigger data-testid="trigger">Open</ns.Trigger>
        </ns.Control>
        <ns.Portal>
          <ns.Positioner>
            <ns.Popup data-testid="popup">
              <ns.Calendar data-testid="calendar">
                <Calendar.PrevButton />
                <Calendar.NextButton />
                <Calendar.Heading data-testid="heading-0" />
                <Calendar.ViewTrigger data-testid="view-trigger" />
                <Days />
                <MonthCells ns={Calendar} />
                <YearCells ns={Calendar} />
              </ns.Calendar>
            </ns.Popup>
          </ns.Positioner>
        </ns.Portal>
      </ns.Root>
      <button type="button" data-testid="outside">
        outside
      </button>
    </div>
  )
}

const trigger = () => screen.getByTestId('trigger')
const dialog = () => screen.queryByRole('dialog')
const view = () => screen.getByTestId('calendar').getAttribute('data-view')

async function open(user: any) {
  await user.click(trigger())
  return screen.findByRole('dialog')
}

describe.skipIf(!ported)('DatePicker views', () => {
  const { render } = createRenderer()

  it('opens on the month view with focus on a month cell with defaultView="month"', async () => {
    const { user } = await render(<Picker rootProps={{ defaultView: 'month' }} />)

    await open(user)
    expect(view()).toBe('month')
    expect(screen.queryByTestId('day-grid')).toBe(null)
    await waitFor(() => expect(cell('2026-11')).toHaveFocus())
  })

  it('closes from the month view with Escape and returns focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    const { user } = await render(<Picker rootProps={{ onOpenChange }} />)

    await open(user)
    await user.click(viewTrigger())
    expect(view()).toBe('month')
    await focusCell('2026-11')
    onOpenChange.mockClear()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(dialog()).toBe(null))
    expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
    expect(trigger()).toHaveFocus()
  })

  it.each([
    {
      name: 'returns to defaultView and reports none once for a view changed in the popup',
      change: true,
      expected: [
        ['month', 'pointer'],
        ['day', 'none'],
      ],
    },
    { name: 'reports nothing for a picker whose view never changed', change: false, expected: [] },
  ])('$name after the close completes', async ({ change, expected }) => {
    const onViewChange = vi.fn()
    const { user } = await render(<Picker rootProps={{ onViewChange }} />)

    await open(user)
    if (change) {
      await user.click(viewTrigger())
    }
    await user.keyboard('{Escape}')
    await waitFor(() => expect(dialog()).toBe(null))
    await realWait(50)
    expect(calls(onViewChange)).toEqual(expected)
    await open(user)
    expect(view()).toBe('day')
  })

  it('does not close with a navigation press', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(<Picker rootProps={{ onValueChange }} />)

    await open(user)
    await user.click(viewTrigger())
    await user.click(cell('2026-12'))
    expect(dialog()).toBeVisible()
    expect(view()).toBe('day')
    expect(screen.getByTestId('heading-0').textContent).toBe(monthName('en-US', '2026-12'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps a DateRangePicker’s pending anchor through the views with the popup open', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(<Picker range rootProps={{ onValueChange }} />)

    await open(user)
    await user.click(cell('2026-11-10'))
    await user.click(viewTrigger())
    await user.click(cell('2026-12'))
    expect(dialog()).toBeVisible()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(status()).toBe(`From ${fullDate('en-US', '2026-11-10')}, choose the end date`)
    await user.click(cell('2026-12-03'))
    expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
      { start: '2026-11-10', end: '2026-12-03' },
    ])
  })

  it('opens in defaultView with Alt+ArrowDown', async () => {
    const { user } = await render(<Picker rootProps={{ defaultView: 'month' }} />)

    await act(() => seg('month', 'input').focus())
    await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
    expect(await screen.findByRole('dialog')).toBeVisible()
    expect(view()).toBe('month')
    await waitFor(() => expect(cell('2026-11')).toHaveFocus())
  })

  it('keeps the trigger’s names with defaultView="month"', async () => {
    const { setProps } = await render(<Picker rootProps={{ defaultView: 'month', value: null }} />)
    expect(trigger()).toHaveAccessibleName('Choose date')

    await setProps({ rootProps: { defaultView: 'month', value: '2026-11-07' } })
    expect(trigger()).toHaveAccessibleName(`Change date, ${fullDate('en-US', '2026-11-07')}`)
  })

  it("reaches the year view in one press with views={['day', 'year']}", async () => {
    const { user } = await render(<Picker rootProps={{ views: ['day', 'year'] }} />)

    await open(user)
    expect(viewTrigger()).toHaveAccessibleName(`${monthName('en-US', '2026-11')}, choose year`)
    await user.click(viewTrigger())
    expect(view()).toBe('year')
    expect(screen.getByTestId('year-grid-0')).toBeTruthy()
    await user.click(cell('2029'))
    expect(view()).toBe('day')
    expect(screen.getByTestId('heading-0').textContent).toBe(monthName('en-US', '2029-11'))
  })
})
