import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from '@base-ui/react/calendar'
import { RangeCalendar } from '@base-ui/react/range-calendar'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  MonthCells,
  TODAY,
  YearCells,
  calls,
  cell,
  flushWarnings,
  focusCell,
  fullDate,
  heading,
  monthName,
  nextButton,
  prevButton,
  queryCell,
  rootElement,
  status,
  viewTrigger,
  warning,
  withAttribute,
  yearName,
  yearPageName,
  spaced,
} from '../neutral/calendarUnitSuite'
import { settle, useWarningClock } from '../neutral/timing'

const ported = (Calendar as Record<string, any> | undefined)?.ViewTrigger != null

function Days(props: { ns: any; extra?: React.ReactNode }) {
  const { ns, extra } = props
  return (
    <ns.Grid data-testid="day-grid">
      {(grid: any) => (
        <>
          <ns.GridHeader>
            <ns.GridRow>
              {grid.weekdays.map((weekday: any) => (
                <ns.HeaderCell key={weekday.index} weekday={weekday.index} />
              ))}
            </ns.GridRow>
          </ns.GridHeader>
          <ns.GridBody>
            {grid.weeks.map((week: any, index: number) => (
              <ns.GridRow key={index}>
                {week.map((entry: any) => (
                  <ns.Cell key={entry.date} date={entry.date}>
                    <ns.Day />
                  </ns.Cell>
                ))}
              </ns.GridRow>
            ))}
            {extra}
          </ns.GridBody>
        </>
      )}
    </ns.Grid>
  )
}

function Views(props: {
  rootProps?: Record<string, any>
  range?: boolean
  extra?: React.ReactNode
}) {
  const { rootProps = {}, range = false, extra } = props
  const ns: any = range ? RangeCalendar : Calendar
  return (
    <div>
      <ns.Root aria-label="Date" locale="en-US" today={TODAY} data-testid="root" {...rootProps}>
        <ns.PrevButton data-testid="prev" />
        <ns.NextButton data-testid="next" />
        <ns.Heading data-testid="heading-0" />
        <ns.ViewTrigger data-testid="view-trigger" />
        <Days ns={ns} extra={extra} />
        <MonthCells ns={ns} />
        <YearCells ns={ns} />
      </ns.Root>
    </div>
  )
}

const dayGrid = () => screen.queryByTestId('day-grid')
const monthGrid = () => screen.queryByTestId('month-grid-0')
const yearGrid = () => screen.queryByTestId('year-grid-0')
const choose = (text: string, what: 'day' | 'month' | 'year') => `${text}, choose ${what}`

describe.skipIf(!ported)('Calendar views', () => {
  const { render, renderToString } = createRenderer()

  describe('views', () => {
    it('starts in the day view, and the ViewTrigger named "November 2026, choose month" shows the month view', async () => {
      const { user } = await render(<Views />)
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      expect(dayGrid()).not.toBe(null)
      expect(monthGrid()).toBe(null)
      expect(viewTrigger()).toHaveAccessibleName(choose(monthName('en-US', '2026-11'), 'month'))

      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(dayGrid()).toBe(null)
      expect(monthGrid()).not.toBe(null)
      expect(screen.getAllByRole('grid')).toHaveLength(1)
      expect(heading()).toBe(yearName('en-US', '2026'))
    })

    it('shows the year view with the next press, the trigger named "2026, choose year" before it', async () => {
      const { user } = await render(<Views />)

      await user.click(viewTrigger())
      expect(viewTrigger()).toHaveAccessibleName(choose(yearName('en-US', '2026'), 'year'))
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'year')
      expect(yearGrid()).not.toBe(null)
      expect(monthGrid()).toBe(null)
      expect(heading()).toBe(spaced(yearPageName('en-US', '2020', '2031')))
    })

    it('returns to the days from the year view with the trigger named "2020 – 2031, choose day"', async () => {
      const { user } = await render(<Views />)

      await user.click(viewTrigger())
      await user.click(viewTrigger())
      expect(viewTrigger()).toHaveAccessibleName(
        choose(yearPageName('en-US', '2020', '2031'), 'day'),
      )
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      expect(dayGrid()).not.toBe(null)
      expect(heading()).toBe(monthName('en-US', '2026-11'))
    })

    it('follows a controlled view', async () => {
      const onViewChange = vi.fn()
      const { user, setProps } = await render(<Views rootProps={{ view: 'day', onViewChange }} />)

      await user.click(viewTrigger())
      expect(calls(onViewChange)).toEqual([['month', 'pointer']])
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      await setProps({ rootProps: { view: 'month', onViewChange } })
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(monthGrid()).not.toBe(null)
    })

    it.each([
      { name: 'a click', key: null, reason: 'pointer' },
      { name: 'Enter', key: '{Enter}', reason: 'keyboard' },
    ])('reports $reason to onViewChange for $name on the trigger', async ({ key, reason }) => {
      const onViewChange = vi.fn()
      const { user } = await render(<Views rootProps={{ onViewChange }} />)

      if (key) {
        await act(() => viewTrigger().focus())
        await user.keyboard(key)
      } else {
        await user.click(viewTrigger())
      }
      expect(calls(onViewChange)).toEqual([['month', reason]])
    })

    it('keeps the view when onViewChange cancels', async () => {
      const onViewChange = vi.fn((_view: string, details: { cancel(): void }) => details.cancel())
      const { user } = await render(<Views rootProps={{ onViewChange }} />)

      await user.click(viewTrigger())
      expect(onViewChange).toHaveBeenCalledTimes(1)
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      expect(dayGrid()).not.toBe(null)
    })

    it.each([
      { view: 'day', previous: 'Previous month', next: 'Next month' },
      { view: 'month', previous: 'Previous year', next: 'Next year' },
      { view: 'year', previous: 'Previous years', next: 'Next years' },
    ])('names Prev and Next in the $view view', async ({ view, previous, next }) => {
      await render(<Views rootProps={{ defaultView: view }} />)
      expect(rootElement()).toHaveAttribute('data-view', view)
      expect(prevButton()).toHaveAccessibleName(previous)
      expect(nextButton()).toHaveAccessibleName(next)
    })

    it('moves visibleMonth by twelve months with Prev in the month view and reports it', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Views rootProps={{ defaultView: 'month', onVisibleMonthChange }} />,
      )

      await user.click(prevButton())
      expect(calls(onVisibleMonthChange)).toEqual([['2025-11', 'pointer']])
      expect(heading()).toBe(yearName('en-US', '2025'))
      expect(cell('2025-03')).toBeTruthy()
    })

    it('moves the page with Prev in the year view and reports nothing', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Views rootProps={{ defaultView: 'year', onVisibleMonthChange }} />,
      )

      await user.click(prevButton())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2008', '2019')))
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
    })

    it("goes from the days to the years and back with views={['day', 'year']}", async () => {
      const { user } = await render(<Views rootProps={{ views: ['day', 'year'] }} />)
      expect(viewTrigger()).toHaveAccessibleName(choose(monthName('en-US', '2026-11'), 'year'))

      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'year')
      expect(monthGrid()).toBe(null)
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'day')
    })
  })

  describe('navigation press', () => {
    it('sets visibleMonth with a month press (pointer) and shows its days, the value unchanged', async () => {
      const onValueChange = vi.fn()
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Views rootProps={{ defaultValue: '2026-11-20', onValueChange, onVisibleMonthChange }} />,
      )

      await user.click(viewTrigger())
      await user.click(cell('2026-03'))
      expect(calls(onVisibleMonthChange)).toEqual([['2026-03', 'pointer']])
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      expect(heading()).toBe(monthName('en-US', '2026-03'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does the same with Enter and reason keyboard', async () => {
      const onVisibleMonthChange = vi.fn()
      const onViewChange = vi.fn()
      const { user } = await render(<Views rootProps={{ onVisibleMonthChange, onViewChange }} />)

      await user.click(viewTrigger())
      await focusCell('2026-03')
      await user.keyboard('{Enter}')
      expect(calls(onVisibleMonthChange)).toEqual([['2026-03', 'keyboard']])
      expect(calls(onViewChange).at(-1)).toEqual(['day', 'keyboard'])
      expect(rootElement()).toHaveAttribute('data-view', 'day')
    })

    it('keeps the month number with a year press: 2026-11 becomes 2031-11', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Views rootProps={{ onVisibleMonthChange }} />)

      await user.click(viewTrigger())
      await user.click(viewTrigger())
      await user.click(cell('2031'))
      expect(calls(onVisibleMonthChange)).toEqual([['2031-11', 'pointer']])
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(heading()).toBe(yearName('en-US', '2031'))
    })

    it('clamps the month of a year press into max', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Views rootProps={{ max: '2031-05-20', onVisibleMonthChange }} />,
      )

      await user.click(viewTrigger())
      await user.click(viewTrigger())
      await user.click(cell('2031'))
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2031-05')
    })

    it('marks the visible month aria-selected, not the selected dates, without aria-multiselectable under multiple', async () => {
      const { user } = await render(
        <Views
          rootProps={{
            multiple: true,
            defaultValue: ['2026-03-04', '2026-05-06'],
            defaultVisibleMonth: '2026-11',
          }}
        />,
      )
      expect(screen.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')

      await user.click(viewTrigger())
      expect(cell('2026-11')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-03')).toHaveAttribute('aria-selected', 'false')
      expect(cell('2026-05')).toHaveAttribute('aria-selected', 'false')
      expect(screen.getByRole('grid')).not.toHaveAttribute('aria-multiselectable')
    })

    it('sets data-has-selection on a month that holds a selected date, with no state word', async () => {
      const { user } = await render(
        <Views rootProps={{ defaultValue: '2026-03-04', defaultVisibleMonth: '2026-11' }} />,
      )

      await user.click(viewTrigger())
      expect(cell('2026-03')).toHaveAttribute('data-has-selection')
      expect(cell('2026-04')).not.toHaveAttribute('data-has-selection')
      expect(cell('2026-03')).toHaveAccessibleName(monthName('en-US', '2026-03'))
    })

    it('keeps a month enabled whose every day isDateDisabled rejects', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Views
          rootProps={{
            isDateDisabled: (date: string) => date.startsWith('2026-03'),
            onVisibleMonthChange,
          }}
        />,
      )

      await user.click(viewTrigger())
      expect(cell('2026-03')).not.toHaveAttribute('aria-disabled')
      await user.click(cell('2026-03'))
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-03')
      expect(heading()).toBe(monthName('en-US', '2026-03'))
    })

    it('names the current month "…, current month" in the month view', async () => {
      const { user } = await render(<Views rootProps={{ defaultVisibleMonth: '2026-05' }} />)

      await user.click(viewTrigger())
      expect(cell('2026-11')).toHaveAttribute('aria-current', 'date')
      expect(cell('2026-11')).toHaveAccessibleName(
        `${monthName('en-US', '2026-11')}, current month`,
      )
      expect(cell('2026-05')).toHaveAccessibleName(`${monthName('en-US', '2026-05')}, selected`)
    })
  })

  describe('focus', () => {
    it('focuses the same day number after a month press, clamped: 31 January to 28 February', async () => {
      const { user } = await render(<Views rootProps={{ defaultVisibleMonth: '2026-01' }} />)

      await focusCell('2026-01-31')
      await user.click(viewTrigger())
      await user.click(cell('2026-02'))
      await waitFor(() => expect(cell('2026-02-28')).toHaveFocus())
    })

    it('focuses the tab stop rule’s day after a month press without a highlighted day', async () => {
      const { user } = await render(<Views />)

      await user.click(viewTrigger())
      await user.click(cell('2026-03'))
      await waitFor(() => expect(cell('2026-03-01')).toHaveFocus())
    })

    it('announces the new month through the same live Heading', async () => {
      const { user } = await render(<Views />)
      const head = screen.getByTestId('heading-0')

      await user.click(viewTrigger())
      await user.click(cell('2026-03'))
      expect(screen.getByTestId('heading-0')).toBe(head)
      expect(head).toHaveAttribute('aria-live', 'polite')
      expect(head.textContent).toBe(monthName('en-US', '2026-03'))
    })

    it('keeps focus on the ViewTrigger after its press and renames it', async () => {
      const { user } = await render(<Views />)

      await act(() => viewTrigger().focus())
      await user.keyboard('{Enter}')
      expect(viewTrigger()).toHaveFocus()
      expect(viewTrigger()).toHaveAccessibleName(choose(yearName('en-US', '2026'), 'year'))
    })

    it('reaches the ViewTrigger with Shift+Tab from the grid', async () => {
      const { user } = await render(<Views />)

      await user.click(viewTrigger())
      await focusCell('2026-03')
      await user.tab({ shift: true })
      expect(viewTrigger()).toHaveFocus()
    })

    it('moves visibleMonth to the next year with ArrowRight on December in the month view', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Views rootProps={{ onVisibleMonthChange }} />)

      await user.click(viewTrigger())
      await focusCell('2026-12')
      await user.keyboard('{ArrowRight}')
      expect(calls(onVisibleMonthChange)).toEqual([['2027-11', 'keyboard']])
      expect(heading()).toBe(yearName('en-US', '2027'))
      await waitFor(() => expect(cell('2027-01')).toHaveFocus())
    })
  })

  describe('range', () => {
    it('keeps a RangeCalendar anchor through the views and commits nothing', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Views range rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-10'))
      await user.click(viewTrigger())
      await user.click(viewTrigger())
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'day')
      expect(cell('2026-11-10')).toHaveAttribute('data-preview-start')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(cell('2026-11-12'))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([
        { start: '2026-11-10', end: '2026-11-12' },
      ])
    })

    it('clears the preview when the view changes', async () => {
      const { user } = await render(<Views range />)

      await user.click(cell('2026-11-10'))
      await user.hover(cell('2026-11-14'))
      expect(withAttribute('data-preview')).toContain('2026-11-12')
      await user.click(viewTrigger())
      expect(withAttribute('data-preview')).toEqual([])
    })

    it('commits nothing with a navigation press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Views range rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-10'))
      await user.click(viewTrigger())
      await user.click(cell('2026-12'))
      expect(heading()).toBe(monthName('en-US', '2026-12'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe(`From ${fullDate('en-US', '2026-11-10')}, choose the end date`)
    })

    it('cancels the anchor with Escape in the month view and keeps the view', async () => {
      const { user } = await render(<Views range />)

      await user.click(cell('2026-11-10'))
      await user.click(viewTrigger())
      await focusCell('2026-12')
      expect(await fireEvent.keyDown(cell('2026-12'), { key: 'Escape' })).toBe(false)
      expect(status()).toBe('Range selection canceled')
      expect(rootElement()).toHaveAttribute('data-view', 'month')
    })
  })

  describe('day grid keys', () => {
    it('focuses the first enabled day of the visible months with Ctrl+Home', async () => {
      const { user } = await render(<Views />)

      await focusCell('2026-11-18')
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(cell('2026-11-01')).toHaveFocus()
    })

    it('focuses the last enabled day of the visible months with Ctrl+End', async () => {
      const { user } = await render(<Views />)

      await focusCell('2026-11-18')
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('2026-11-30')).toHaveFocus()
    })

    it('skips disabled days with Ctrl+Home and Ctrl+End', async () => {
      const { user } = await render(
        <Views
          rootProps={{
            max: '2026-11-27',
            isDateDisabled: (date: string) => date === '2026-11-01' || date === '2026-11-02',
          }}
        />,
      )

      await focusCell('2026-11-18')
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(cell('2026-11-03')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('2026-11-27')).toHaveFocus()
    })
  })

  describe('typeahead', () => {
    it('focuses a month by its name in the month view', async () => {
      const { user } = await render(<Views rootProps={{ defaultView: 'month' }} />)

      await focusCell('2026-01')
      await user.keyboard('s')
      expect(cell('2026-09')).toHaveFocus()
    })

    it('focuses a year by its digits in the year view', async () => {
      const { user } = await render(<Views rootProps={{ defaultView: 'year' }} />)

      await focusCell('2021')
      await user.keyboard('2029')
      expect(cell('2029')).toHaveFocus()
    })
  })

  describe('server', () => {
    it('renders the month grid on the server with defaultView="month"', async () => {
      const { container } = await renderToString(<Views rootProps={{ defaultView: 'month' }} />)
      expect(container.querySelector('[data-testid="month-grid-0"]')).not.toBe(null)
      expect(container.querySelector('[data-testid="day-grid"]')).toBe(null)
      expect(container.querySelector('[data-value="2026-11"]')).toHaveAttribute(
        'aria-selected',
        'true',
      )
    })

    it('hydrates the month view with no mismatch', async () => {
      const { hydrate } = await renderToString(<Views rootProps={{ defaultView: 'month' }} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(queryCell('2026-11-07')).toBe(null)
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for view="week" and shows the days', async () => {
      await expect(async () => {
        await render(<Views rootProps={{ view: 'week' }} />)
        await flushWarnings()
      }).toWarnDev(warning('Calendar', 'view', 'week'))
      expect(dayGrid()).not.toBe(null)
    })

    it('warns for a month Cell in the day Grid', async () => {
      await expect(async () => {
        await render(
          <Views
            extra={
              <Calendar.GridRow>
                <Calendar.Cell month="2026-11" data-testid="stray" />
              </Calendar.GridRow>
            }
          />,
        )
        await flushWarnings()
      }).toWarnDev(warning('Cell', 'month'))
      expect(screen.getByTestId('stray')).not.toHaveAttribute('role')
    })
  })
})
