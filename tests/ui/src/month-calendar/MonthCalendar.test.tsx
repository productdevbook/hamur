import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as MonthCalendarModule from '@base-ui/react/month-calendar'
import * as YearCalendarModule from '@base-ui/react/year-calendar'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  MonthCells,
  TODAY,
  TYPEAHEAD_RESET,
  UnitCalendar,
  allCells,
  calls,
  cell,
  cellValues,
  describeCalendarUnit,
  flushWarnings,
  focusCell,
  heading,
  hiddenInputs,
  monthName,
  monthShort,
  nextButton,
  prevButton,
  queryCell,
  rootElement,
  stubbedInputType,
  submitted,
  tabStops,
  viewTrigger,
  warning,
  withoutFormatRange,
  yearName,
  yearPageFallback,
  yearPageName,
  yearText,
  spaced,
} from '../neutral/calendarUnitSuite'
import type { UnitCalendarProps } from '../neutral/calendarUnitSuite'
import { cancelledReset } from '../neutral/formReset'
import { realWait, settle, useWarningClock } from '../neutral/timing'

const MonthCalendar = (MonthCalendarModule as Record<string, any>).MonthCalendar
const YearCalendar = (YearCalendarModule as Record<string, any>).YearCalendar
const ported = MonthCalendar != null

const OUT_OF_RANGE = 'The value is outside the allowed range.'
const months2026 = Array.from(
  { length: 12 },
  (_, index) => `2026-${String(index + 1).padStart(2, '0')}`,
)

function Months(props: Omit<UnitCalendarProps, 'ns' | 'unit'>) {
  return <UnitCalendar ns={MonthCalendar} unit="month" {...props} />
}

const rowLengths = (grid: HTMLElement) =>
  Array.from(grid.querySelectorAll('tbody tr')).map((row) => row.querySelectorAll('td').length)

describe.skipIf(!ported)('<MonthCalendar />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a table role="grid" labelled by the Heading and named by its year', async () => {
      await render(<Months />)
      const grid = screen.getByRole('grid')
      const head = screen.getByTestId('heading-0')
      expect(grid.tagName).toBe('TABLE')
      expect(head.textContent).toBe(yearName('en-US', '2026'))
      expect(grid).toHaveAttribute('aria-labelledby', head.id)
      expect(grid).toHaveAttribute('aria-label', yearName('en-US', '2026'))
      expect(grid).toHaveAccessibleName(yearName('en-US', '2026'))
    })

    it('renders no thead, th or column header', async () => {
      await render(<Months />)
      expect(screen.getByRole('grid').querySelector('thead, th')).toBe(null)
      expect(screen.queryAllByRole('columnheader')).toHaveLength(0)
    })

    it.each([
      { name: 'three rows of four by default', columns: undefined, rows: [4, 4, 4] },
      { name: 'four rows of three with columns={3}', columns: 3, rows: [3, 3, 3, 3] },
    ])('renders $name', async ({ columns, rows }) => {
      await render(<Months rootProps={{ columns }} />)
      expect(rowLengths(screen.getByRole('grid'))).toEqual(rows)
    })

    it('renders each month as a td gridcell with its ISO value and its full name', async () => {
      await render(<Months />)
      expect(cellValues()).toEqual(months2026)
      expect(allCells().every((element) => element.tagName === 'TD')).toBe(true)
      expect(cell('2026-01')).toHaveAccessibleName(monthName('en-US', '2026-01'))
      expect(cell('2026-06')).toHaveAccessibleName(monthName('en-US', '2026-06'))
    })

    it('shows the short standalone month name in Month', async () => {
      await render(<Months />)
      const month = cell('2026-01').firstElementChild as HTMLElement
      expect(month.tagName).toBe('SPAN')
      expect(month.textContent).toBe(monthShort('en-US', '2026-01'))
    })

    it('marks the current month with aria-current="date", data-current and "current month"', async () => {
      await render(<Months />)
      expect(cell('2026-11')).toHaveAttribute('aria-current', 'date')
      expect(cell('2026-11')).toHaveAttribute('data-current')
      expect(cell('2026-11').firstElementChild).toHaveAttribute('data-current')
      expect(cell('2026-11')).toHaveAccessibleName(
        `${monthName('en-US', '2026-11')}, current month`,
      )
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(1)
      expect(cell('2026-10')).not.toHaveAttribute('data-current')
    })

    it('sets aria-selected true and the selected word on the selected month, false on the others', async () => {
      await render(<Months rootProps={{ defaultValue: '2026-03' }} />)
      expect(cell('2026-03')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-03')).toHaveAccessibleName(`${monthName('en-US', '2026-03')}, selected`)
      expect(
        allCells()
          .filter((element) => element !== cell('2026-03'))
          .every((element) => element.getAttribute('aria-selected') === 'false'),
      ).toBe(true)
    })

    it('marks a disabled month aria-disabled with no aria-selected', async () => {
      await render(
        <Months rootProps={{ isMonthDisabled: (month: string) => month === '2026-04' }} />,
      )
      expect(cell('2026-04')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-04')).toHaveAttribute('data-disabled')
      expect(cell('2026-04')).not.toHaveAttribute('aria-selected')
      expect(cell('2026-05')).not.toHaveAttribute('aria-disabled')
    })

    it('gives exactly one cell tabindex="0"', async () => {
      await render(<Months />)
      expect(tabStops()).toHaveLength(1)
      expect(allCells().filter((element) => element.tabIndex === -1)).toHaveLength(11)
    })

    it('renders the Root as a group with data-view="month", a polite atomic first Heading and Prev and Next named per year', async () => {
      await render(<Months />)
      expect(screen.getByRole('group', { name: 'Period' })).toBe(rootElement())
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(screen.getByTestId('heading-0')).toHaveAttribute('aria-live', 'polite')
      expect(screen.getByTestId('heading-0')).toHaveAttribute('aria-atomic', 'true')
      expect(prevButton()).toHaveAccessibleName('Previous year')
      expect(nextButton()).toHaveAccessibleName('Next year')
    })
  })

  describeCalendarUnit({
    name: 'MonthCalendar',
    unit: 'month',
    ns: MonthCalendar,
    sample: { first: '2026-03', afterFirst: '2026-04', second: '2026-05', third: '2026-09' },
    current: '2026-11',
    away: {
      rootProps: {
        defaultVisibleYear: '2027',
        isMonthDisabled: (month: string) => month === '2027-01',
      },
      stop: '2027-02',
    },
    maxBelowThird: '2026-08',
    disabledProp: 'isMonthDisabled',
    visibleChange: 'onVisibleYearChange',
  })

  describe('keyboard', () => {
    it('moves a month with ArrowRight and ArrowLeft', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onValueChange }} />)

      await focusCell('2026-05')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-06')).toHaveFocus()
      expect(cell('2026-06')).toHaveAttribute('data-highlighted')
      expect(tabStops()).toEqual([cell('2026-06')])
      await user.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(cell('2026-04')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('swaps ArrowLeft and ArrowRight in right to left', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Months />
        </DirectionProvider>,
      )

      await focusCell('2026-05')
      await user.keyboard('{ArrowLeft}')
      expect(cell('2026-06')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(cell('2026-04')).toHaveFocus()
    })

    it.each([
      { name: 'four by default', columns: undefined, down: '2026-10', up: '2026-02' },
      { name: 'three with columns={3}', columns: 3, down: '2026-09', up: '2026-03' },
    ])('moves $name months with ArrowDown and ArrowUp', async ({ columns, down, up }) => {
      const { user } = await render(<Months rootProps={{ columns }} />)

      await focusCell('2026-06')
      await user.keyboard('{ArrowDown}')
      expect(cell(down)).toHaveFocus()
      await focusCell('2026-06')
      await user.keyboard('{ArrowUp}')
      expect(cell(up)).toHaveFocus()
    })

    it('focuses January 2027 from December 2026 with ArrowRight and pages with reason keyboard', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onVisibleYearChange }} />)

      await focusCell('2026-12')
      await user.keyboard('{ArrowRight}')
      expect(calls(onVisibleYearChange)).toEqual([['2027', 'keyboard']])
      expect(heading()).toBe(yearName('en-US', '2027'))
      await waitFor(() => expect(cell('2027-01')).toHaveFocus())
    })

    it('goes to the first and last month of the row with Home and End', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-06')
      await user.keyboard('{Home}')
      expect(cell('2026-05')).toHaveFocus()
      await user.keyboard('{End}')
      expect(cell('2026-08')).toHaveFocus()
    })

    it('goes to the first and last enabled month of the shown years with Ctrl+Home and Ctrl+End', async () => {
      const { user } = await render(<Months rootProps={{ min: '2026-02', max: '2026-10' }} />)

      await focusCell('2026-06')
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(cell('2026-02')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('2026-10')).toHaveFocus()
    })

    it.each([
      { name: 'PageDown', key: '{PageDown}', to: '2027-05', year: '2027' },
      { name: 'PageUp', key: '{PageUp}', to: '2025-05', year: '2025' },
    ])('moves twelve months with $name', async ({ key, to, year }) => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onVisibleYearChange }} />)

      await focusCell('2026-05')
      await user.keyboard(key)
      expect(calls(onVisibleYearChange)).toEqual([[year, 'keyboard']])
      await waitFor(() => expect(cell(to)).toHaveFocus())
    })

    it('moves 120 months with Shift+PageDown', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-05')
      await user.keyboard('{Shift>}{PageDown}{/Shift}')
      expect(heading()).toBe(yearName('en-US', '2036'))
      await waitFor(() => expect(cell('2036-05')).toHaveFocus())
    })

    it('skips a disabled month in the direction of the key', async () => {
      const { user } = await render(
        <Months rootProps={{ isMonthDisabled: (month: string) => month === '2026-06' }} />,
      )

      await focusCell('2026-05')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-07')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(cell('2026-05')).toHaveFocus()
    })

    it('clamps a target at max', async () => {
      const { user } = await render(<Months rootProps={{ max: '2026-10' }} />)

      await focusCell('2026-08')
      await user.keyboard('{ArrowDown}')
      expect(cell('2026-10')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(cell('2026-10')).toHaveFocus()
      expect(heading()).toBe(yearName('en-US', '2026'))
    })

    it('leaves focus where it is when the next year holds only disabled months', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(
        <Months
          rootProps={{
            max: '2027-12',
            isMonthDisabled: (month: string) => month.startsWith('2027'),
            onVisibleYearChange,
          }}
        />,
      )

      await focusCell('2026-12')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-12')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(cell('2026-12')).toHaveFocus()
      expect(onVisibleYearChange).not.toHaveBeenCalled()
    })

    it('does nothing with Ctrl, Alt or Meta and ArrowRight', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-05')
      await user.keyboard('{Control>}{ArrowRight}{/Control}')
      await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
      await user.keyboard('{Meta>}{ArrowRight}{/Meta}')
      expect(cell('2026-05')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-06')).toHaveFocus()
    })

    it('handles no key on a button outside the grid', async () => {
      const onVisibleYearChange = vi.fn()
      await render(<Months rootProps={{ onVisibleYearChange }} />)

      await act(() => nextButton().focus())
      expect(await fireEvent.keyDown(nextButton(), { key: 'PageDown' })).toBe(true)
      expect(onVisibleYearChange).not.toHaveBeenCalled()
      await focusCell('2026-05')
      expect(await fireEvent.keyDown(cell('2026-05'), { key: 'PageDown' })).toBe(false)
      expect(onVisibleYearChange).toHaveBeenCalledTimes(1)
    })

    it('does nothing with Enter on an unavailable month', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months
          rootProps={{ onValueChange, isMonthUnavailable: (month: string) => month === '2026-06' }}
        />,
      )

      await focusCell('2026-06')
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}{Enter}')
      expect(calls(onValueChange)).toEqual([['2026-07', 'keyboard']])
    })
  })

  describe('typeahead', () => {
    it('focuses September with s', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-01')
      await user.keyboard('s')
      expect(cell('2026-09')).toHaveFocus()
    })

    it('focuses May with m, a, y in one burst, and cycles March then May with m alone', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-01')
      await user.keyboard('may')
      expect(cell('2026-05')).toHaveFocus()
      await realWait(TYPEAHEAD_RESET)
      await focusCell('2026-01')
      await user.keyboard('m')
      expect(cell('2026-03')).toHaveFocus()
      await user.keyboard('m')
      expect(cell('2026-05')).toHaveFocus()
    })

    it('starts over with j after 500 ms', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-11')
      await user.keyboard('ma')
      expect(cell('2026-03')).toHaveFocus()
      await realWait(TYPEAHEAD_RESET)
      await user.keyboard('j')
      expect(cell('2026-06')).toHaveFocus()
    })

    it('focuses the eleventh month with 1, 1 in ja-JP', async () => {
      const { user } = await render(<Months rootProps={{ locale: 'ja-JP' }} />)

      await focusCell('2026-01')
      await user.keyboard('11')
      expect(cell('2026-11')).toHaveFocus()
    })

    it('skips a disabled month', async () => {
      const { user } = await render(
        <Months rootProps={{ isMonthDisabled: (month: string) => month === '2026-01' }} />,
      )

      await focusCell('2026-11')
      await user.keyboard('j')
      expect(cell('2026-06')).toHaveFocus()
    })

    it('moves nothing when typing in an input outside the grid', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <div>
          <Months rootProps={{ onHighlightChange }} />
          <input data-testid="text" />
        </div>,
      )
      const text = screen.getByTestId('text') as HTMLInputElement

      await act(() => text.focus())
      await user.keyboard('s')
      expect(text).toHaveFocus()
      expect(text.value).toBe('s')
      expect(onHighlightChange).not.toHaveBeenCalled()
    })
  })

  describe('paging', () => {
    it('moves visibleYear by one with Prev and Next and reports pointer', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Months rootProps={{ onVisibleYearChange }} />)

      await user.click(nextButton())
      expect(heading()).toBe(yearName('en-US', '2027'))
      expect(cell('2027-05')).toBeTruthy()
      await user.click(prevButton())
      expect(heading()).toBe(yearName('en-US', '2026'))
      expect(calls(onVisibleYearChange)).toEqual([
        ['2027', 'pointer'],
        ['2026', 'pointer'],
      ])
    })

    it('renders two grids headed by their years with visibleYears={2}', async () => {
      await render(<Months grids={2} rootProps={{ visibleYears: 2 }} />)
      const grids = screen.getAllByRole('grid')
      expect(grids).toHaveLength(2)
      expect(heading(0)).toBe(yearName('en-US', '2026'))
      expect(heading(1)).toBe(yearName('en-US', '2027'))
      expect(grids[1]).toHaveAttribute('aria-labelledby', screen.getByTestId('heading-1').id)
      expect(grids[1].contains(cell('2027-05'))).toBe(true)
      expect(screen.getByTestId('heading-1')).not.toHaveAttribute('aria-live')
    })

    it.each([
      { pageBehavior: 'visible', next: '2028' },
      { pageBehavior: 'single', next: '2027' },
    ])(
      'pages to $next with Next, visibleYears={2} and pageBehavior $pageBehavior',
      async ({ pageBehavior, next }) => {
        const onVisibleYearChange = vi.fn()
        const { user } = await render(
          <Months grids={2} rootProps={{ visibleYears: 2, pageBehavior, onVisibleYearChange }} />,
        )

        await user.click(nextButton())
        expect(calls(onVisibleYearChange)).toEqual([[next, 'pointer']])
        expect(heading(0)).toBe(yearName('en-US', next))
      },
    )

    it('marks Prev aria-disabled at the year of min and ignores a press', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Months rootProps={{ min: '2026-03', onVisibleYearChange }} />)

      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')
      expect(prevButton()).not.toHaveAttribute('disabled')
      expect(nextButton()).not.toHaveAttribute('aria-disabled')
      await user.click(prevButton())
      expect(onVisibleYearChange).not.toHaveBeenCalled()
      expect(heading()).toBe(yearName('en-US', '2026'))
    })

    it('follows a controlled visibleYear', async () => {
      const onVisibleYearChange = vi.fn()
      const { user, setProps } = await render(
        <Months rootProps={{ visibleYear: '2026', onVisibleYearChange }} />,
      )

      await user.click(nextButton())
      expect(calls(onVisibleYearChange)).toEqual([['2027', 'pointer']])
      expect(heading()).toBe(yearName('en-US', '2026'))
      await setProps({ rootProps: { visibleYear: '2027', onVisibleYearChange } })
      expect(heading()).toBe(yearName('en-US', '2027'))
    })

    it('keeps the page when onVisibleYearChange cancels', async () => {
      const onVisibleYearChange = vi.fn((_year: string, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Months rootProps={{ onVisibleYearChange }} />)

      await user.click(nextButton())
      expect(onVisibleYearChange).toHaveBeenCalledTimes(1)
      expect(heading()).toBe(yearName('en-US', '2026'))
      expect(cell('2026-05')).toBeTruthy()
    })

    it('lands focus on the target of a key that leaves the page once the page renders', async () => {
      const { user } = await render(<Months />)

      await focusCell('2026-12')
      await user.keyboard('{ArrowDown}')
      expect(heading()).toBe(yearName('en-US', '2027'))
      await waitFor(() => expect(cell('2027-04')).toHaveFocus())
      expect(tabStops()).toEqual([cell('2027-04')])
    })
  })

  describe('bounds', () => {
    it('disables January and February with min="2026-03"', async () => {
      await render(<Months rootProps={{ min: '2026-03' }} />)
      expect(cell('2026-01')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-02')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-03')).not.toHaveAttribute('aria-disabled')
    })

    it('keeps March enabled with min="2026-03-15"', async () => {
      await render(<Months rootProps={{ min: '2026-03-15' }} />)
      expect(cell('2026-02')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-03')).not.toHaveAttribute('aria-disabled')
    })

    it.each([{ max: '2027-02' }, { max: '2027-02-01' }])(
      'keeps February 2027 enabled and disables March with max="$max"',
      async ({ max }) => {
        await render(<Months rootProps={{ max, defaultVisibleYear: '2027' }} />)
        expect(cell('2027-02')).not.toHaveAttribute('aria-disabled')
        expect(cell('2027-03')).toHaveAttribute('aria-disabled', 'true')
      },
    )

    it('keeps both edges selectable with min="2025-11" and max="2026-02"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months rootProps={{ min: '2025-11', max: '2026-02', onValueChange }} />,
      )

      expect(cell('2026-02')).not.toHaveAttribute('aria-disabled')
      await user.click(cell('2026-02'))
      await user.click(prevButton())
      expect(cell('2025-11')).not.toHaveAttribute('aria-disabled')
      expect(cell('2025-10')).toHaveAttribute('aria-disabled', 'true')
      await user.click(cell('2025-11'))
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual(['2026-02', '2025-11'])
    })

    it('disables and skips the months isMonthDisabled rejects', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months
          rootProps={{ onValueChange, isMonthDisabled: (month: string) => month === '2026-06' }}
        />,
      )

      expect(cell('2026-06')).toHaveAttribute('aria-disabled', 'true')
      await user.click(cell('2026-06'))
      expect(onValueChange).not.toHaveBeenCalled()
      await focusCell('2026-05')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-07')).toHaveFocus()
    })

    it('lets a month isMonthUnavailable rejects hold focus but not be selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months
          rootProps={{ onValueChange, isMonthUnavailable: (month: string) => month === '2026-06' }}
        />,
      )

      expect(cell('2026-06')).toHaveAttribute('data-unavailable')
      expect(cell('2026-06')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-06')).toHaveAccessibleName(`${monthName('en-US', '2026-06')}, unavailable`)
      await focusCell('2026-05')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-06')).toHaveFocus()
      await user.click(cell('2026-06'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('reads min="2020" and max="2026" as January 2020 to December 2026', async () => {
      const { setProps } = await render(
        <Months rootProps={{ min: '2020', max: '2026', visibleYear: '2020' }} />,
      )
      expect(cell('2020-01')).not.toHaveAttribute('aria-disabled')
      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')

      await setProps({ rootProps: { min: '2020', max: '2026', visibleYear: '2026' } })
      expect(cell('2026-12')).not.toHaveAttribute('aria-disabled')
      expect(nextButton()).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('year view', () => {
    it('shows the year view with the ViewTrigger named "{year}, choose year"', async () => {
      const { user } = await render(<Months />)
      expect(viewTrigger()).toHaveAccessibleName(`${yearName('en-US', '2026')}, choose year`)
      expect(viewTrigger()).toHaveAttribute('type', 'button')

      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'year')
      expect(screen.getByRole('grid')).toHaveAccessibleName(yearPageName('en-US', '2020', '2031'))
      expect(screen.queryByTestId('month-grid-0')).toBe(null)
      expect(queryCell('2026-05')).toBe(null)
      expect(screen.getAllByRole('grid')).toHaveLength(1)
    })

    it('marks the shown year aria-selected in the year view', async () => {
      const { user } = await render(<Months />)

      await user.click(viewTrigger())
      expect(cell('2026')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2025')).toHaveAttribute('aria-selected', 'false')
    })

    it('renders the year grid without aria-multiselectable under multiple', async () => {
      const { user } = await render(
        <Months rootProps={{ multiple: true, defaultValue: ['2026-03'] }} />,
      )
      expect(screen.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')

      await user.click(viewTrigger())
      expect(screen.getByRole('grid')).not.toHaveAttribute('aria-multiselectable')
    })

    it('shows the months of a pressed year with focus on its November, reporting the year then the view', async () => {
      const events: unknown[][] = []
      const onVisibleYearChange = vi.fn((year: string, details: { reason: string }) =>
        events.push(['year', year, details.reason]),
      )
      const onViewChange = vi.fn((view: string, details: { reason: string }) =>
        events.push(['view', view, details.reason]),
      )
      const { user } = await render(<Months rootProps={{ onVisibleYearChange, onViewChange }} />)

      await user.click(viewTrigger())
      events.length = 0
      await user.click(cell('2030'))
      expect(events).toEqual([
        ['year', '2030', 'pointer'],
        ['view', 'month', 'pointer'],
      ])
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(heading()).toBe(yearName('en-US', '2030'))
      await waitFor(() => expect(cell('2030-11')).toHaveFocus())
    })

    it('keeps the value through a year press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Months rootProps={{ defaultValue: '2026-03', onValueChange }} />,
      )

      await user.click(viewTrigger())
      await user.click(cell('2030'))
      expect(heading()).toBe(yearName('en-US', '2030'))
      await user.click(viewTrigger())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2030', '2041')))
      await user.click(prevButton())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2018', '2029')))
      await user.click(cell('2026'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell('2026-03')).toHaveAttribute('aria-selected', 'true')
    })

    it('names the trigger "{page}, choose month" in the year view and returns to the months', async () => {
      const { user } = await render(<Months />)

      await user.click(viewTrigger())
      expect(viewTrigger()).toHaveAccessibleName(
        `${yearPageName('en-US', '2020', '2031')}, choose month`,
      )
      expect(viewTrigger()).toHaveAttribute('data-view', 'year')
      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(viewTrigger()).toHaveAccessibleName(`${yearName('en-US', '2026')}, choose year`)
    })

    it('ends the year page at max and does not disable year cells by isMonthDisabled', async () => {
      const { user } = await render(
        <Months rootProps={{ max: '2028-06', isMonthDisabled: () => true }} />,
      )

      await user.click(viewTrigger())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2017', '2028')))
      expect(queryCell('2029')).toBe(null)
      expect(cell('2017')).not.toHaveAttribute('aria-disabled')
      expect(cell('2026')).not.toHaveAttribute('aria-disabled')
      expect(cell('2028')).not.toHaveAttribute('aria-disabled')
    })

    it("stays in the month view with views={['month']}", async () => {
      const onViewChange = vi.fn()
      const { user } = await render(<Months rootProps={{ views: ['month'], onViewChange }} />)

      await user.click(viewTrigger())
      expect(rootElement()).toHaveAttribute('data-view', 'month')
      expect(screen.getByTestId('month-grid-0')).toBeTruthy()
      expect(onViewChange).not.toHaveBeenCalled()
    })
  })

  describe('values', () => {
    it("selects '2026-11'", async () => {
      await render(<Months rootProps={{ defaultValue: '2026-11' }} />)
      expect(cell('2026-11')).toHaveAttribute('aria-selected', 'true')
      expect(rootElement()).not.toHaveAttribute('data-empty')
    })

    it("warns for '2026-11-07' and ignores it", async () => {
      await expect(async () => {
        await render(<Months rootProps={{ defaultValue: '2026-11-07' }} />)
        await realWait(50)
      }).toWarnDev(warning('MonthCalendar', 'value', '2026-11-07'))
      expect(document.querySelectorAll('[role="gridcell"][aria-selected="true"]')).toHaveLength(0)
      expect(rootElement()).toHaveAttribute('data-empty')
    })

    it("warns for '02026-11' and ignores it", async () => {
      await expect(async () => {
        await render(<Months rootProps={{ defaultValue: '02026-11' }} />)
        await realWait(50)
      }).toWarnDev(warning('MonthCalendar', 'value', '02026-11'))
      expect(cell('2026-11')).toHaveAttribute('aria-selected', 'false')
    })

    it("takes '10000-01' and names it January 10000", async () => {
      await render(<Months rootProps={{ defaultValue: '10000-01' }} />)
      expect(cell('10000-01')).toHaveAttribute('aria-selected', 'true')
      expect(cell('10000-01')).toHaveAccessibleName(`${monthName('en-US', '10000-01')}, selected`)
    })

    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Months rootProps={{ value: '2026-03', onValueChange }} />,
      )

      await user.click(cell('2026-05'))
      expect(calls(onValueChange)).toEqual([['2026-05', 'pointer']])
      expect(cell('2026-03')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-05')).toHaveAttribute('aria-selected', 'false')
      await setProps({ rootProps: { value: '2026-05', onValueChange } })
      expect(cell('2026-05')).toHaveAttribute('aria-selected', 'true')
    })

    it('reports nothing when the value changes from outside', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(<Months rootProps={{ value: '2026-03', onValueChange }} />)

      await setProps({ rootProps: { value: '2026-05', onValueChange } })
      expect(cell('2026-05')).toHaveAttribute('aria-selected', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('forms', () => {
    it('renders a hidden input type="month" with name, value, min and max', async () => {
      await render(
        <Months
          rootProps={{ name: 'billing', defaultValue: '2026-11', min: '2026-01', max: '2027-12' }}
        />,
      )
      const input = document.querySelector('input[name="billing"]') as HTMLInputElement
      expect(input).toHaveAttribute('type', 'month')
      expect(input).toHaveAttribute('aria-hidden', 'true')
      expect(input).toHaveAttribute('tabindex', '-1')
      expect(input.value).toBe('2026-11')
      expect(input).toHaveAttribute('min', '2026-01')
      expect(input).toHaveAttribute('max', '2027-12')
    })

    it('fails valueMissing while required and empty', async () => {
      const { user } = await render(<Months rootProps={{ name: 'billing', required: true }} />)
      const input = document.querySelector('input[name="billing"]') as HTMLInputElement
      expect(input.validity.valueMissing).toBe(true)
      expect(rootElement()).toHaveAttribute('data-required')

      await user.click(cell('2026-05'))
      expect(input.validity.valueMissing).toBe(false)
    })

    it('submits one entry per month with multiple and keeps a nameless validation input', async () => {
      await render(
        <form data-testid="form">
          <Months
            rootProps={{ name: 'months', multiple: true, defaultValue: ['2026-05', '2026-03'] }}
          />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['months', '2026-03'],
        ['months', '2026-05'],
      ])
      expect(hiddenInputs().filter((input) => !input.hasAttribute('name'))).toHaveLength(1)
    })

    it('sets the outOfRange custom validity where the month input reads as text, and clears it inside the range', async () => {
      await stubbedInputType(async () => {
        const { user } = await render(
          <Months rootProps={{ name: 'billing', min: '2026-01', defaultValue: '2025-12' }} />,
        )
        const input = document.querySelector('input[name="billing"]') as HTMLInputElement
        expect(input.validity.customError).toBe(true)
        expect(input.validationMessage).toBe(OUT_OF_RANGE)

        await user.click(cell('2026-03'))
        expect(input.validity.customError).toBe(false)
      })
    })

    it.skipIf(isJSDOM)(
      'reports an outside value through the browser’s range validity',
      async () => {
        await render(
          <Months rootProps={{ name: 'billing', min: '2026-01', defaultValue: '2025-12' }} />,
        )
        const input = document.querySelector('input[name="billing"]') as HTMLInputElement
        expect(
          input.type === 'month'
            ? input.validity.rangeUnderflow
            : input.validationMessage === OUT_OF_RANGE,
        ).toBe(true)
      },
    )

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Months rootProps={{ name: 'billing', defaultValue: '2026-11' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await user.click(cell('2026-05'))
      expect(submitted(form)).toEqual([['billing', '2026-05']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['billing', '2026-11']])
      expect(cell('2026-11')).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <form data-testid="form">
          <Months rootProps={{ name: 'billing', defaultValue: '2026-11', onValueChange }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await user.click(cell('2026-05'))
      expect(submitted(form)).toEqual([['billing', '2026-05']])

      const reset = () => user.click(screen.getByRole('button', { name: 'reset' }))
      expect(await cancelledReset(reset)).toBe(1)
      expect(submitted(form)).toEqual([['billing', '2026-05']])
      expect(cell('2026-05')).toHaveAttribute('aria-selected', 'true')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it("gives '2026-11' to Field's validate and to Form", async () => {
      const validate = vi.fn(() => null)
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="billing" validate={validate} validationMode="onBlur">
            <Field.Label>Billing month</Field.Label>
            <Months nav={false} after rootProps={{ 'aria-label': undefined }} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      expect(screen.getByRole('group', { name: 'Billing month' })).toBe(rootElement())

      await user.click(cell('2026-11'))
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect((validate.mock.calls.at(-1) as unknown[])[0]).toBe('2026-11')
      await user.click(screen.getByRole('button', { name: 'submit' }))
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(onFormSubmit.mock.calls[0][0]).toEqual({ billing: '2026-11' })
    })
  })

  describe('labels and locales', () => {
    it('names a cell with the Gregorian November in fa-IR', async () => {
      await render(<Months rootProps={{ locale: 'fa-IR' }} />)
      const name = cell('2026-11').getAttribute('aria-label') ?? ''
      const persian = new Intl.DateTimeFormat('fa-IR', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(Date.UTC(2026, 10, 15))
      expect(name.startsWith(monthName('fa-IR', '2026-11'))).toBe(true)
      expect(name.startsWith(persian)).toBe(false)
    })

    it('heads the grid with the Gregorian 2026 in th-TH', async () => {
      await render(<Months rootProps={{ locale: 'th-TH' }} />)
      expect(heading()).toBe(yearName('th-TH', '2026'))
      expect(heading()).toContain('2026')
    })

    it('names a cell with the de-DE month and year', async () => {
      await render(<Months rootProps={{ locale: 'de-DE' }} />)
      expect(cell('2026-06')).toHaveAccessibleName(monthName('de-DE', '2026-06'))
    })

    it('writes the Year in Arabic-Indic digits in ar-EG', async () => {
      const { user } = await render(<Months rootProps={{ locale: 'ar-EG' }} />)

      await user.click(viewTrigger())
      expect(cell('2026').firstElementChild?.textContent).toBe(yearText('ar-EG', '2026'))
      expect(cell('2026').firstElementChild?.textContent).not.toBe('2026')
    })

    it('takes the name of Prev from labels.previousYear', async () => {
      await render(<Months rootProps={{ labels: { previousYear: 'Vorheriges Jahr' } }} />)
      expect(prevButton()).toHaveAccessibleName('Vorheriges Jahr')
      expect(nextButton()).toHaveAccessibleName('Next year')
    })

    it('heads the year page "2020 – 2031" without formatRange', async () => {
      await withoutFormatRange(async () => {
        const { user } = await render(<Months />)

        await user.click(viewTrigger())
        expect(heading()).toBe(spaced(yearPageFallback('en-US', '2020', '2031')))
      })
    })
  })

  describe('server', () => {
    it('hydrates with no mismatch warning', async () => {
      const { hydrate } = await renderToString(<Months rootProps={{ defaultValue: '2026-03' }} />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
          await settle()
        }).not.toErrorDev()
      }).not.toWarnDev()
      expect(cell('2026-03')).toHaveAttribute('aria-selected', 'true')
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for a full-date value', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ defaultValue: '2026-11-07' }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthCalendar', 'value', '2026-11-07'))
    })

    it('warns for columns={5}', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ columns: 5 }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthCalendar', 'columns', '5'))
    })

    it('warns for a Cell with month and year', async () => {
      await expect(async () => {
        await render(
          <MonthCalendar.Root aria-label="Period" locale="en-US" today={TODAY}>
            <MonthCells
              ns={MonthCalendar}
              cellProps={(entry) => (entry.month === '2026-01' ? { year: '2026' } : {})}
            />
          </MonthCalendar.Root>,
        )
        await flushWarnings()
      }).toWarnDev(warning('Cell', 'month', 'year'))
    })

    it('warns for views without month', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ views: ['year'] }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthCalendar', 'views', 'month'))
    })

    it('warns for a MonthGrid inside a YearCalendar', async () => {
      await expect(async () => {
        await render(
          <YearCalendar.Root aria-label="Period" locale="en-US" today={TODAY}>
            <MonthCells ns={MonthCalendar} />
          </YearCalendar.Root>,
        )
        await flushWarnings()
      }).toWarnDev(warning('MonthGrid', 'YearCalendar'))
    })

    it('warns for value without onValueChange', async () => {
      await expect(async () => {
        await render(<Months rootProps={{ value: '2026-11' }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthCalendar', 'onValueChange'))
    })
  })
})
