import * as React from 'react'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledWeek,
  FormWeek,
  GermanWeek,
  IsoWeek,
  LABEL,
  PortugalWeek,
  SaturdayWeek,
  TODAY,
  Week,
  WeekCalendar,
  WeekGrid,
  cell,
  cells,
  focusRow,
  fullDate,
  grid,
  heading,
  hiddenInput,
  localeDigits,
  monthLabel,
  nextButton,
  ported,
  prevButton,
  row,
  rowStarts,
  rowWeeks,
  rows,
  status,
  submitted,
  tabStops,
  wait,
  weekName,
  weekNumber,
  weekdayNames,
} from './fixtures'

const US_NOVEMBER = [
  ['2026-11-01', '45'],
  ['2026-11-08', '46'],
  ['2026-11-15', '47'],
  ['2026-11-22', '48'],
  ['2026-11-29', '49'],
]

const ISO_NOVEMBER = [
  ['2026-10-26', '44'],
  ['2026-11-02', '45'],
  ['2026-11-09', '46'],
  ['2026-11-16', '47'],
  ['2026-11-23', '48'],
  ['2026-11-30', '49'],
]

type Cell = [weekYear: number, week: number, start: string, end: string]

const BOUNDARY: { date: string; iso: Cell; us: Cell; saturday: Cell }[] = [
  {
    date: '2025-12-27',
    iso: [2025, 52, '2025-12-22', '2025-12-28'],
    us: [2025, 52, '2025-12-21', '2025-12-27'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2025-12-28',
    iso: [2025, 52, '2025-12-22', '2025-12-28'],
    us: [2026, 1, '2025-12-28', '2026-01-03'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2025-12-29',
    iso: [2026, 1, '2025-12-29', '2026-01-04'],
    us: [2026, 1, '2025-12-28', '2026-01-03'],
    saturday: [2026, 1, '2025-12-27', '2026-01-02'],
  },
  {
    date: '2026-01-04',
    iso: [2026, 1, '2025-12-29', '2026-01-04'],
    us: [2026, 2, '2026-01-04', '2026-01-10'],
    saturday: [2026, 2, '2026-01-03', '2026-01-09'],
  },
  {
    date: '2026-11-08',
    iso: [2026, 45, '2026-11-02', '2026-11-08'],
    us: [2026, 46, '2026-11-08', '2026-11-14'],
    saturday: [2026, 46, '2026-11-07', '2026-11-13'],
  },
  {
    date: '2026-11-11',
    iso: [2026, 46, '2026-11-09', '2026-11-15'],
    us: [2026, 46, '2026-11-08', '2026-11-14'],
    saturday: [2026, 46, '2026-11-07', '2026-11-13'],
  },
  {
    date: '2026-12-26',
    iso: [2026, 52, '2026-12-21', '2026-12-27'],
    us: [2026, 52, '2026-12-20', '2026-12-26'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-27',
    iso: [2026, 52, '2026-12-21', '2026-12-27'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-28',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2026-12-31',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2027-01-01',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 1, '2026-12-26', '2027-01-01'],
  },
  {
    date: '2027-01-02',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 1, '2026-12-27', '2027-01-02'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
  {
    date: '2027-01-03',
    iso: [2026, 53, '2026-12-28', '2027-01-03'],
    us: [2027, 2, '2027-01-03', '2027-01-09'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
  {
    date: '2027-01-04',
    iso: [2027, 1, '2027-01-04', '2027-01-10'],
    us: [2027, 2, '2027-01-03', '2027-01-09'],
    saturday: [2027, 2, '2027-01-02', '2027-01-08'],
  },
]

const RULE_FIXTURES = [
  { ruleName: 'en-US', key: 'us', props: {} },
  { ruleName: 'weekRule="iso"', key: 'iso', props: { weekRule: 'iso' } },
  { ruleName: 'ar-EG', key: 'saturday', props: { locale: 'ar-EG' } },
] as const

const BOUNDARY_CASES = BOUNDARY.flatMap((entry) =>
  RULE_FIXTURES.map(({ ruleName, key, props }) => {
    const [weekYear, week, start, end] = entry[key]
    return { date: entry.date, ruleName, props, expected: { start, end, weekYear, week } }
  }),
)

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

async function expectOneWarning(run: () => Promise<unknown>, message: RegExp) {
  await expect(async () => {
    await run()
    await wait(20)
  }).toWarnDev([message])
}

const NAME_WARNING = /WeekCalendar has no accessible name/
const invalidValue = (value: string) =>
  new RegExp(
    `^Base UI: WeekCalendar \`?(value|defaultValue)\`? must be an ISO 8601 date such as "2026-11-09", but received "?${escape(value)}"?\\.`,
  )
const invalidMinimalDays = (value: string) =>
  new RegExp(
    `^Base UI: WeekCalendar \`?minimalDays\`? must be an integer from 1 to 7, but received ${escape(value)}\\.`,
  )
const ISO_CONFLICT = /^Base UI: WeekCalendar has weekRule="iso" with `?firstDayOfWeek`?/
const notWeekStart = (value: string) =>
  new RegExp(
    `^Base UI: WeekCalendar\\.Row received "?${escape(value)}"?, which is not the first day of a week`,
  )
const ROW_OUTSIDE_GRID = /^Base UI: WeekCalendar\.Row must be inside WeekCalendar\.Grid\./
const NUMBER_OUTSIDE_ROW = /^Base UI: WeekCalendar\.WeekNumber must be inside WeekCalendar\.Row\./

function useMockedClock(iso: string) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(iso))
  onTestFinished(() => {
    vi.useRealTimers()
  })
}

const rowSnapshot = (container: ParentNode) =>
  Array.from(container.querySelectorAll('tbody tr')).map((element) => [
    element.getAttribute('data-value'),
    element.getAttribute('aria-label'),
    element.getAttribute('aria-selected'),
    element.getAttribute('tabindex'),
    element.getAttribute('data-week'),
    element.getAttribute('data-week-year'),
    element.querySelector('th')?.textContent,
  ])

describe.skipIf(!ported)('<WeekCalendar />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders a group named by the Field label', async () => {
      await render(<Week />)
      expect(screen.getByRole('group', { name: LABEL })).toBe(screen.getByTestId('root'))
    })

    it('renders a table grid labelled by the Heading, with the month as its aria-label and no aria-multiselectable', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      const head = screen.getByTestId('heading')
      expect(head.tagName).toBe('H2')
      expect(head.textContent).toBe(monthLabel('2026-11'))
      expect(grid().tagName).toBe('TABLE')
      expect(grid()).toHaveAttribute('aria-labelledby', head.id)
      expect(grid()).toHaveAttribute('aria-label', monthLabel('2026-11'))
      expect(grid()).toHaveAccessibleName(monthLabel('2026-11'))
      expect(grid()).not.toHaveAttribute('aria-multiselectable')
    })

    it('renders the week number header and seven weekday headers from Sunday', async () => {
      await render(<Week />)
      const headers = Array.from(grid().querySelectorAll('thead th'))
      expect(headers).toHaveLength(8)
      const [numberHeader, ...weekdays] = headers
      expect(numberHeader).toBe(screen.getByTestId('week-number-header'))
      expect(numberHeader).toHaveAttribute('scope', 'col')
      expect(numberHeader).toHaveAttribute('aria-label', 'Week number')
      expect(numberHeader.textContent).toBe('Wk')
      expect(weekdays.map((header) => header.textContent)).toEqual(weekdayNames('short'))
      expect(weekdays.map((header) => header.getAttribute('aria-label'))).toEqual(
        weekdayNames('long'),
      )
      expect(weekdays.map((header) => header.getAttribute('abbr'))).toEqual(weekdayNames('long'))
      expect(weekdays.every((header) => header.getAttribute('scope') === 'col')).toBe(true)
    })

    it.each([
      { name: 'en-US', Fixture: Week, expected: US_NOVEMBER },
      { name: 'weekRule="iso"', Fixture: IsoWeek, expected: ISO_NOVEMBER },
    ])(
      'renders the November 2026 rows of $name with their first days and numbers',
      async ({ Fixture, expected }) => {
        await render(<Fixture />)
        expect(
          rows().map((element) => [
            element.getAttribute('data-value'),
            element.getAttribute('data-week'),
          ]),
        ).toEqual(expected)
        expect(rows().every((element) => element.getAttribute('data-week-year') === '2026')).toBe(
          true,
        )
        expect(
          rows().map((element) => weekNumber(element.getAttribute('data-value')!).textContent),
        ).toEqual(expected.map(([, number]) => number))
      },
    )

    it('writes role="row" on every body row and no aria-current', async () => {
      await render(<Week />)
      expect(rows()).toHaveLength(5)
      for (const element of rows()) {
        expect(element.tagName).toBe('TR')
        expect(element).toHaveAttribute('role', 'row')
        expect(element).not.toHaveAttribute('aria-current')
      }
    })

    it('gives exactly one row tabindex="0" and every other row tabindex="-1"', async () => {
      await render(<Week />)
      expect(tabStops()).toEqual([row('2026-11-08')])
      expect(
        rows()
          .filter((element) => element !== row('2026-11-08'))
          .map((element) => element.getAttribute('tabindex')),
      ).toEqual(['-1', '-1', '-1', '-1'])
    })

    it('sets aria-selected true on the selected row and false on every other row', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
      expect(row('2026-11-08')).toHaveAttribute('data-selected')
      expect(
        rows()
          .filter((element) => element !== row('2026-11-08'))
          .map((element) => element.getAttribute('aria-selected')),
      ).toEqual(['false', 'false', 'false', 'false'])
    })

    it('gives no day cell a tabindex or aria-selected and keeps the Day free of roles', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      expect(cells()).toHaveLength(35)
      for (const element of cells()) {
        expect(element.tagName).toBe('TD')
        expect(element).not.toHaveAttribute('tabindex')
        expect(element).not.toHaveAttribute('aria-selected')
      }
      const day = cell('2026-11-09').firstElementChild as HTMLElement
      expect(day.tagName).toBe('SPAN')
      expect(day.textContent).toBe('9')
      expect(day).not.toHaveAttribute('role')
      expect(day).not.toHaveAttribute('tabindex')
    })

    it('copies the row state onto its cells and Days', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      expect(cell('2026-11-09')).toHaveAttribute('data-selected')
      expect(cell('2026-11-09').firstElementChild).toHaveAttribute('data-selected')
      expect(cell('2026-11-16')).not.toHaveAttribute('data-selected')
      expect(cell('2026-11-08')).toHaveAttribute('data-weekend')
      expect(cell('2026-11-09')).not.toHaveAttribute('data-weekend')
    })

    it('renders each WeekNumber as a row header named "Week {n}", never focusable', async () => {
      await render(<Week />)
      for (const [start, number] of US_NOVEMBER) {
        const header = weekNumber(start)
        expect(header.tagName).toBe('TH')
        expect(header).toHaveAttribute('role', 'rowheader')
        expect(header).toHaveAttribute('scope', 'row')
        expect(header).toHaveAccessibleName(`Week ${number}`)
        expect(header).not.toHaveAttribute('tabindex')
      }
    })

    it('marks today\'s cell aria-current="date" and names it with the full date and today', async () => {
      await render(<Week />)
      expect(cell(TODAY)).toHaveAttribute('aria-current', 'date')
      expect(cell(TODAY)).toHaveAttribute('data-today')
      expect(cell(TODAY)).toHaveAccessibleName(`${fullDate(TODAY)}, today`)
      expect(cell('2026-11-12')).toHaveAccessibleName(fullDate('2026-11-12'))
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('renders the outside days of every row with data-outside-month', async () => {
      await render(<Week />)
      expect(row('2026-11-29').querySelectorAll('[role="gridcell"]')).toHaveLength(7)
      expect(cell('2026-11-30')).not.toHaveAttribute('data-outside-month')
      expect(cell('2026-12-01')).toHaveAttribute('data-outside-month')
      expect(cell('2026-12-05')).toHaveAttribute('data-outside-month')
      expect(cell('2026-12-05').textContent).toBe('5')
    })

    it('renders six rows with fixedWeeks, the added one an outside week that can be chosen', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week fixedWeeks onValueChange={onValueChange} />)
      expect(rowStarts()).toEqual([...US_NOVEMBER.map(([start]) => start), '2026-12-06'])
      expect(row('2026-12-06')).toHaveAttribute('aria-selected', 'false')
      await user.click(cell('2026-12-08'))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-12-06')
    })
  })

  describe('names', () => {
    it('names the selected current row with its number, its range and the state words', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      expect(row('2026-11-08')).toHaveAccessibleName(
        weekName('2026-11-08', '2026-11-14', 46, { words: ['current week', 'selected'] }),
      )
      expect(row('2026-11-15')).toHaveAccessibleName(weekName('2026-11-15', '2026-11-21', 47))
    })

    it("names the US December grid's last row as week 1 of the next year", async () => {
      await render(<Week defaultVisibleMonth="2026-12" />)
      expect(rowStarts().at(-1)).toBe('2026-12-27')
      expect(row('2026-12-27')).toHaveAccessibleName(weekName('2026-12-27', '2027-01-02', 1))
    })

    it.each([
      { name: 'December 2026', month: '2026-12' },
      { name: 'January 2027', month: '2027-01' },
    ])('names the ISO week 53 row the same in the $name grid', async ({ month }) => {
      await render(<IsoWeek defaultVisibleMonth={month} />)
      expect(row('2026-12-28')).toHaveAccessibleName(weekName('2026-12-28', '2027-01-03', 53))
      expect(row('2026-12-28')).toHaveAttribute('data-week', '53')
      expect(row('2026-12-28')).toHaveAttribute('data-week-year', '2026')
    })

    it('names a de-DE row with the English labels and the German dates', async () => {
      await render(<GermanWeek defaultVisibleMonth="2026-12" />)
      expect(row('2026-12-28')).toHaveAccessibleName(
        weekName('2026-12-28', '2027-01-03', 53, { locale: 'de-DE' }),
      )
    })

    it('names a de-DE row with the week and to labels given', async () => {
      await render(
        <GermanWeek defaultVisibleMonth="2026-12" labels={{ week: 'KW {week}', to: 'bis' }} />,
      )
      expect(row('2026-12-28')).toHaveAccessibleName(
        weekName('2026-12-28', '2027-01-03', 53, { locale: 'de-DE', week: 'KW {week}', to: 'bis' }),
      )
      expect(weekNumber('2026-12-28')).toHaveAccessibleName('KW 53')
    })

    it('shows ar-EG week numbers in Arabic-Indic digits and keeps data-week ASCII', async () => {
      await render(<SaturdayWeek />)
      expect(weekNumber('2026-11-07').textContent).toBe(localeDigits(46, 'ar-EG'))
      expect(weekNumber('2026-11-07').textContent).not.toBe('46')
      expect(row('2026-11-07')).toHaveAttribute('data-week', '46')
      expect(row('2026-11-07')).toHaveAttribute('data-week-year', '2026')
    })

    it('ends the name of an unavailable row with "unavailable"', async () => {
      await render(<Week isWeekUnavailable={(week: any) => week.start === '2026-11-15'} />)
      expect(row('2026-11-15')).toHaveAccessibleName(
        weekName('2026-11-15', '2026-11-21', 47, { words: ['unavailable'] }),
      )
    })
  })

  describe('rule', () => {
    it.each(BOUNDARY_CASES)(
      'reports $date under $ruleName as week $expected.week of $expected.weekYear',
      async ({ date, props, expected }) => {
        const onValueChange = vi.fn()
        const { user } = await render(
          <ControlledWeek
            {...props}
            initialMonth={date.slice(0, 7)}
            onValueChange={onValueChange}
          />,
        )
        await user.click(cell(date))
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe(expected.start)
        expect(onValueChange.mock.calls[0][1].week).toEqual(expected)
        expect(row(expected.start)).toHaveAttribute('aria-selected', 'true')
      },
    )

    it('numbers de-DE weeks as ISO and starts its rows on Monday', async () => {
      await render(<GermanWeek />)
      expect(
        rows().map((element) => [
          element.getAttribute('data-value'),
          element.getAttribute('data-week'),
        ]),
      ).toEqual(ISO_NOVEMBER)
    })

    it.each([
      { month: '2025-12', first: '2025-11-30', start: '2025-12-28', week: '53', weekYear: '2025' },
      { month: '2026-12', first: '2026-11-29', start: '2026-12-27', week: '52', weekYear: '2026' },
    ])(
      'starts pt-PT rows on Sunday and numbers the row of $start week $week of $weekYear',
      async ({ month, first, start, week, weekYear }) => {
        await render(<PortugalWeek defaultVisibleMonth={month} />)
        expect(rowStarts()[0]).toBe(first)
        expect(row(start)).toHaveAttribute('data-week', week)
        expect(row(start)).toHaveAttribute('data-week-year', weekYear)
      },
    )

    it('starts en-US-u-fw-mon rows on Monday', async () => {
      await render(<Week locale="en-US-u-fw-mon" />)
      expect(rowStarts()[0]).toBe('2026-10-26')
      expect(grid().querySelectorAll('thead th')[1].textContent).toBe(weekdayNames('short')[1])
    })

    it('gives (1, 1) with firstDayOfWeek={1} alone', async () => {
      await render(<Week firstDayOfWeek={1} defaultVisibleMonth="2026-12" />)
      expect(rowStarts()[0]).toBe('2026-11-30')
      expect(row('2026-12-28')).toHaveAttribute('data-week', '1')
      expect(row('2026-12-28')).toHaveAttribute('data-week-year', '2027')
    })

    it('gives (0, 4) with minimalDays={4} alone', async () => {
      await render(<Week minimalDays={4} defaultVisibleMonth="2026-12" />)
      expect(rowStarts()[0]).toBe('2026-11-29')
      expect(row('2026-12-27')).toHaveAttribute('data-week', '52')
      expect(row('2026-12-27')).toHaveAttribute('data-week-year', '2026')
    })

    it.each([
      { name: '0', minimalDays: 0 },
      { name: '8', minimalDays: 8 },
      { name: '2.5', minimalDays: 2.5 },
    ])(
      'warns once for minimalDays={$name} and keeps the locale’s minimal days',
      async ({ name, minimalDays }) => {
        await expectOneWarning(async () => {
          const { setProps } = await render(<Week minimalDays={minimalDays} />)
          await setProps({ minimalDays, today: '2026-11-12' })
        }, invalidMinimalDays(name))
        expect(rowWeeks()).toEqual(US_NOVEMBER.map(([, number]) => number))
      },
    )

    it('warns once for weekRule="iso" with firstDayOfWeek={0} and starts rows on Sunday', async () => {
      await expectOneWarning(async () => {
        const { setProps } = await render(<IsoWeek firstDayOfWeek={0} />)
        await setProps({ firstDayOfWeek: 0, today: '2026-11-12' })
      }, ISO_CONFLICT)
      expect(rowStarts()[0]).toBe('2026-11-01')
    })
  })

  describe('value', () => {
    it.each([
      { name: 'en-US', Fixture: Week, start: '2026-11-08' },
      { name: 'weekRule="iso"', Fixture: IsoWeek, start: '2026-11-09' },
    ])(
      'reads defaultValue="2026-11-11" as its week’s first day under $name',
      async ({ Fixture, start }) => {
        const onValueChange = vi.fn()
        await render(
          <Fixture name="week" defaultValue="2026-11-11" onValueChange={onValueChange} />,
        )
        expect(row(start)).toHaveAttribute('aria-selected', 'true')
        expect(hiddenInput()).toHaveValue(start)
        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it("selects the week of a controlled '2026-11-12'", async () => {
      const onValueChange = vi.fn()
      await render(<Week value="2026-11-12" onValueChange={onValueChange} />)
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it.each([{ value: '2026-13-01' }, { value: 'yesterday' }])(
      "warns once for the value '$value' and selects nothing",
      async ({ value }) => {
        await expectOneWarning(async () => {
          const { setProps } = await render(<Week value={value} />)
          await setProps({ value, today: '2026-11-12' })
        }, invalidValue(value))
        expect(
          rows().filter((element) => element.getAttribute('aria-selected') === 'true'),
        ).toEqual([])
        expect(screen.getByTestId('root')).toHaveAttribute('data-empty')
      },
    )

    it('reports the first day, the reason and the week to onValueChange', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week onValueChange={onValueChange} />)
      await user.click(cell('2026-11-18'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(onValueChange.mock.calls[0][1].week).toEqual({
        start: '2026-11-15',
        end: '2026-11-21',
        weekYear: 2026,
        week: 47,
      })
    })

    it('keeps the value when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: any) => details.cancel())
      const { user } = await render(
        <Week defaultValue="2026-11-11" onValueChange={onValueChange} />,
      )
      await user.click(cell('2026-11-18'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
      expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'false')
    })

    it('reports null with a null week when the selected row is chosen again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Week defaultValue="2026-11-11" onValueChange={onValueChange} />,
      )
      await user.click(cell('2026-11-10'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].week).toBe(null)
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'false')
    })

    it('keeps the selected row with disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Week defaultValue="2026-11-11" disallowEmptySelection onValueChange={onValueChange} />,
      )
      await user.click(cell('2026-11-10'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
    })

    it('warns once for a Row whose value is not a week start, and the row cannot be chosen', async () => {
      const onValueChange = vi.fn()
      let rendered: any
      await expectOneWarning(async () => {
        rendered = await render(
          <Week
            onValueChange={onValueChange}
            rowValue={(start: string) => (start === '2026-11-15' ? '2026-11-16' : start)}
          />,
        )
      }, notWeekStart('2026-11-16'))
      await rendered.user.click(cell('2026-11-18'))
      expect(onValueChange).not.toHaveBeenCalled()
      await rendered.user.click(cell('2026-11-25'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('selection', () => {
    it.each([
      { name: 'the first day', date: '2026-11-15' },
      { name: 'a middle day', date: '2026-11-18' },
      { name: 'the last day', date: '2026-11-21' },
    ])('chooses the row on a click on $name', async ({ date }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week onValueChange={onValueChange} />)
      await user.click(cell(date))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
    })

    it('chooses the row on a click on its WeekNumber', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week onValueChange={onValueChange} />)
      await user.click(weekNumber('2026-11-15'))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    })

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
      'chooses the focused row with $key and reports the keyboard',
      async ({ key }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Week onValueChange={onValueChange} />)
        await focusRow('2026-11-15')
        expect(onValueChange).not.toHaveBeenCalled()
        await user.keyboard(key)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
        expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      },
    )

    it('moves focus but chooses nothing when readOnly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week readOnly onValueChange={onValueChange} />)
      expect(grid()).toHaveAttribute('aria-readonly', 'true')
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.click(cell('2026-11-25'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'false')
    })

    it('marks every row aria-disabled, leaves no tab stop and ignores presses when disabled', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week disabled onValueChange={onValueChange} />)
      expect(screen.getByTestId('root')).toHaveAttribute('aria-disabled', 'true')
      expect(grid()).toHaveAttribute('aria-disabled', 'true')
      expect(rows().every((element) => element.getAttribute('aria-disabled') === 'true')).toBe(true)
      expect(rows().some((element) => element.hasAttribute('aria-selected'))).toBe(false)
      expect(tabStops()).toEqual([])
      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')
      expect(nextButton()).toHaveAttribute('aria-disabled', 'true')
      await user.click(cell('2026-11-18'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('says the chosen week in the status region after a click and after Enter', async () => {
      const { user } = await render(<Week />)
      expect(status().textContent).toBe('')
      await user.click(cell('2026-11-18'))
      expect(status().textContent).toBe(`${weekName('2026-11-15', '2026-11-21', 47)} selected`)
      await focusRow('2026-11-22')
      await user.keyboard('{Enter}')
      expect(status().textContent).toBe(`${weekName('2026-11-22', '2026-11-28', 48)} selected`)
    })

    it('says "Week selection cleared" after a clear', async () => {
      const { user } = await render(<Week defaultValue="2026-11-11" />)
      await user.click(cell('2026-11-10'))
      expect(status().textContent).toBe('Week selection cleared')
    })

    it('keeps the status region on arrow keys and on a controlled change', async () => {
      const { user, setProps } = await render(<Week value="2026-11-11" />)
      expect(status().textContent).toBe('')
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
      expect(status().textContent).toBe('')
      await setProps({ value: '2026-11-22' })
      expect(row('2026-11-22')).toHaveAttribute('aria-selected', 'true')
      expect(status().textContent).toBe('')
    })

    it('renders one status region', async () => {
      await render(<Week />)
      expect(document.querySelectorAll('[role="status"]')).toHaveLength(1)
    })
  })

  describe('keyboard', () => {
    it.each([
      { name: 'ArrowDown', key: '{ArrowDown}', to: '2026-11-15' },
      { name: 'ArrowRight', key: '{ArrowRight}', to: '2026-11-15' },
      { name: 'ArrowUp', key: '{ArrowUp}', to: '2026-11-01' },
      { name: 'ArrowLeft', key: '{ArrowLeft}', to: '2026-11-01' },
    ])('$name moves focus from the row of 2026-11-08 to $to', async ({ key, to }) => {
      const onValueChange = vi.fn()
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Week onValueChange={onValueChange} onVisibleMonthChange={onVisibleMonthChange} />,
      )
      await focusRow('2026-11-08')
      await user.keyboard(key)
      expect(row(to)).toHaveFocus()
      expect(row(to)).toHaveAttribute('data-highlighted')
      expect(row('2026-11-08')).not.toHaveAttribute('data-highlighted')
      expect(tabStops()).toEqual([row(to)])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'ArrowLeft', key: '{ArrowLeft}', to: '2026-11-14' },
      { name: 'ArrowRight', key: '{ArrowRight}', to: '2026-10-31' },
    ])('$name moves to $to in right-to-left ar-EG', async ({ key, to }) => {
      const { user } = await render(<SaturdayWeek />)
      await focusRow('2026-11-07')
      await user.keyboard(key)
      expect(row(to)).toHaveFocus()
    })

    it('Home and End focus the first and last enabled row of the grid', async () => {
      const { user } = await render(<Week />)
      await focusRow('2026-11-15')
      await user.keyboard('{Home}')
      expect(row('2026-11-01')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('2026-11-29')).toHaveFocus()
    })

    it('Home and End pass over disabled rows', async () => {
      const { user } = await render(
        <Week
          isWeekDisabled={(week: any) => week.start === '2026-11-01' || week.start === '2026-11-29'}
        />,
      )
      await focusRow('2026-11-15')
      await user.keyboard('{Home}')
      expect(row('2026-11-08')).toHaveFocus()
      await user.keyboard('{End}')
      expect(row('2026-11-22')).toHaveFocus()
    })

    it('ArrowDown on the last US November row focuses 2026-12-06 and shows December', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Week onVisibleMonthChange={onVisibleMonthChange} />)
      await focusRow('2026-11-29')
      await user.keyboard('{ArrowDown}')
      expect(heading()).toBe(monthLabel('2026-12'))
      expect(row('2026-12-06')).toHaveFocus()
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('ArrowUp on the first ISO November row focuses 2026-10-19 and shows October', async () => {
      const { user } = await render(<IsoWeek />)
      await focusRow('2026-10-26')
      await user.keyboard('{ArrowUp}')
      expect(heading()).toBe(monthLabel('2026-10'))
      expect(row('2026-10-19')).toHaveFocus()
    })

    it('ArrowDown from the ISO row of 2026-11-23 focuses 2026-11-30, which November shows, and keeps the month', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<IsoWeek onVisibleMonthChange={onVisibleMonthChange} />)
      await focusRow('2026-11-23')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-30')).toHaveFocus()
      expect(heading()).toBe(monthLabel('2026-11'))
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
    })

    it.each([
      {
        name: 'PageDown',
        Fixture: Week,
        from: '2026-11-08',
        key: '{PageDown}',
        to: '2026-12-06',
        month: '2026-12',
      },
      {
        name: 'PageDown (ISO, first row)',
        Fixture: IsoWeek,
        from: '2026-10-26',
        key: '{PageDown}',
        to: '2026-11-30',
        month: '2026-12',
      },
      {
        name: 'Shift+PageDown',
        Fixture: Week,
        from: '2026-11-08',
        key: '{Shift>}{PageDown}{/Shift}',
        to: '2027-11-07',
        month: '2027-11',
      },
      {
        name: 'PageUp',
        Fixture: Week,
        from: '2026-11-08',
        key: '{PageUp}',
        to: '2026-10-04',
        month: '2026-10',
      },
      {
        name: 'Shift+PageUp',
        Fixture: Week,
        from: '2026-11-08',
        key: '{Shift>}{PageUp}{/Shift}',
        to: '2025-11-02',
        month: '2025-11',
      },
    ])('$name from $from focuses $to in $month', async ({ Fixture, from, key, to, month }) => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Fixture onVisibleMonthChange={onVisibleMonthChange} />)
      await focusRow(from)
      await user.keyboard(key)
      expect(heading()).toBe(monthLabel(month))
      expect(row(to)).toHaveFocus()
      expect(onVisibleMonthChange.mock.calls.at(-1)![0]).toBe(month)
      expect(onVisibleMonthChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    })

    it('passes over a disabled target in the key’s direction', async () => {
      const { user } = await render(
        <Week isWeekDisabled={(week: any) => week.start === '2026-11-15'} />,
      )
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-22')).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(row('2026-11-08')).toHaveFocus()
    })

    it('stops at a run of disabled weeks without hanging', async () => {
      const { user } = await render(
        <Week isWeekDisabled={(week: any) => week.start > '2026-11-08'} />,
      )
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-08')).toHaveFocus()
      expect(heading()).toBe(monthLabel('2026-11'))
    })

    it('does not handle arrow keys with Ctrl, Alt or Meta', async () => {
      const { user } = await render(<Week />)
      await focusRow('2026-11-08')
      await user.keyboard('{Control>}{ArrowDown}{/Control}')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      await user.keyboard('{Meta>}{ArrowDown}{/Meta}')
      expect(row('2026-11-08')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
    })

    it('handles the keys only when a row is the target', async () => {
      const onVisibleMonthChange = vi.fn()
      await render(<Week onVisibleMonthChange={onVisibleMonthChange} />)
      await act(() => prevButton().focus())
      expect(await fireEvent.keyDown(prevButton(), { key: 'ArrowDown' })).toBe(true)
      expect(await fireEvent.keyDown(prevButton(), { key: 'PageDown' })).toBe(true)
      expect(prevButton()).toHaveFocus()
      expect(tabStops()).toEqual([row('2026-11-08')])
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      await focusRow('2026-11-08')
      expect(await fireEvent.keyDown(row('2026-11-08'), { key: 'ArrowDown' })).toBe(false)
      expect(row('2026-11-15')).toHaveFocus()
    })

    it('chooses nothing with Enter on an unavailable row it can focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Week
          onValueChange={onValueChange}
          isWeekUnavailable={(week: any) => week.start === '2026-11-15'}
        />,
      )
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it("reports each focused row's first day to onHighlightChange and null on leaving", async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(
        <Week nav={false} after onHighlightChange={onHighlightChange} />,
      )
      await user.tab()
      expect(row('2026-11-08')).toHaveFocus()
      expect(onHighlightChange).toHaveBeenLastCalledWith('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(onHighlightChange).toHaveBeenLastCalledWith('2026-11-15')
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })
  })

  describe('tab stop', () => {
    it('enters with Tab on the row that last had focus', async () => {
      const { user } = await render(<Week nav={false} after defaultValue="2026-11-11" />)
      await user.tab()
      expect(row('2026-11-08')).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
      await user.tab()
      expect(screen.getByTestId('after')).toHaveFocus()
      await user.tab({ shift: true })
      expect(row('2026-11-15')).toHaveFocus()
    })

    it.each([
      { name: 'the selected row', props: { defaultValue: '2026-11-20' }, stop: '2026-11-15' },
      { name: 'the current week without a selection', props: {}, stop: '2026-11-08' },
      {
        name: 'the first enabled row when the current week is not shown',
        props: {
          defaultVisibleMonth: '2026-12',
          isWeekDisabled: (week: any) => week.start === '2026-11-29',
        },
        stop: '2026-12-06',
      },
      {
        name: 'the current week when the selected row is disabled',
        props: {
          defaultValue: '2026-11-20',
          isWeekDisabled: (week: any) => week.start === '2026-11-15',
        },
        stop: '2026-11-08',
      },
    ])('gives the only tab stop to $name and enters there with Tab', async ({ props, stop }) => {
      const { user } = await render(<Week nav={false} {...props} />)
      expect(tabStops()).toEqual([row(stop)])
      await user.tab()
      expect(row(stop)).toHaveFocus()
    })

    it('moves the tab stop when a new max disables its row, and keeps exactly one', async () => {
      const { setProps } = await render(<Week nav={false} defaultValue="2026-11-22" />)
      expect(tabStops()).toEqual([row('2026-11-22')])
      await setProps({ max: '2026-11-15' })
      expect(row('2026-11-22')).toHaveAttribute('aria-disabled', 'true')
      expect(tabStops()).toEqual([row('2026-11-08')])
    })

    it('does not move focus into the calendar on mount', async () => {
      await render(<Week defaultValue="2026-11-11" />)
      expect(document.activeElement).toBe(document.body)
    })
  })

  describe('bounds', () => {
    it('disables the row of 2026-11-08 with min="2026-11-11" (the bound is not snapped)', async () => {
      await render(<Week min="2026-11-11" />)
      expect(row('2026-11-08')).toHaveAttribute('aria-disabled', 'true')
      expect(row('2026-11-08')).toHaveAttribute('data-disabled')
      expect(row('2026-11-08')).not.toHaveAttribute('aria-selected')
      expect(row('2026-11-15')).not.toHaveAttribute('aria-disabled')
      expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'false')
    })

    it('enables the row of 2026-11-08 with min="2026-11-08"', async () => {
      await render(<Week min="2026-11-08" />)
      expect(row('2026-11-08')).not.toHaveAttribute('aria-disabled')
      expect(row('2026-11-01')).toHaveAttribute('aria-disabled', 'true')
    })

    it('enables 2026-11-15 and disables 2026-11-22 with max="2026-11-21"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Week max="2026-11-21" onValueChange={onValueChange} />)
      expect(row('2026-11-15')).not.toHaveAttribute('aria-disabled')
      expect(row('2026-11-22')).toHaveAttribute('aria-disabled', 'true')
      await user.click(cell('2026-11-24'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it("marks Prev aria-disabled in min's month and ignores its press", async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Week min="2026-11-08" onVisibleMonthChange={onVisibleMonthChange} />,
      )
      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')
      expect(prevButton()).not.toBeDisabled()
      await user.click(prevButton())
      expect(heading()).toBe(monthLabel('2026-11'))
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
    })

    it('disables the ISO week 53 row with isWeekDisabled and ArrowDown skips it', async () => {
      const { user } = await render(
        <IsoWeek defaultVisibleMonth="2026-12" isWeekDisabled={(week: any) => week.week === 53} />,
      )
      expect(row('2026-12-28')).toHaveAttribute('aria-disabled', 'true')
      expect(row('2026-12-28')).not.toHaveAttribute('aria-selected')
      await focusRow('2026-12-21')
      await user.keyboard('{ArrowDown}')
      expect(heading()).toBe(monthLabel('2027-01'))
      expect(row('2027-01-04')).toHaveFocus()
    })

    it('passes the Week to isWeekDisabled and isWeekUnavailable', async () => {
      const isWeekDisabled = vi.fn(() => false)
      const isWeekUnavailable = vi.fn(() => false)
      await render(
        <IsoWeek
          defaultVisibleMonth="2026-12"
          isWeekDisabled={isWeekDisabled}
          isWeekUnavailable={isWeekUnavailable}
        />,
      )
      const week53 = { start: '2026-12-28', end: '2027-01-03', weekYear: 2026, week: 53 }
      expect(isWeekDisabled.mock.calls.map((call: any[]) => call[0])).toContainEqual(week53)
      expect(isWeekUnavailable.mock.calls.map((call: any[]) => call[0])).toContainEqual(week53)
    })

    it('keeps an unavailable row focusable, aria-disabled and without aria-selected', async () => {
      const { user } = await render(
        <Week isWeekUnavailable={(week: any) => week.start === '2026-11-15'} />,
      )
      expect(row('2026-11-15')).toHaveAttribute('aria-disabled', 'true')
      expect(row('2026-11-15')).toHaveAttribute('data-unavailable')
      expect(row('2026-11-15')).not.toHaveAttribute('aria-selected')
      await focusRow('2026-11-08')
      await user.keyboard('{ArrowDown}')
      expect(row('2026-11-15')).toHaveFocus()
    })
  })

  describe('paging', () => {
    it('moves the visible month with Prev and Next and reports a pointer reason', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Week onVisibleMonthChange={onVisibleMonthChange} />)
      await user.click(nextButton())
      expect(heading()).toBe(monthLabel('2026-12'))
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('pointer')
      await user.click(prevButton())
      await user.click(prevButton())
      expect(heading()).toBe(monthLabel('2026-10'))
      expect(onVisibleMonthChange.mock.calls[2][0]).toBe('2026-10')
    })

    it('follows a controlled visibleMonth', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user, setProps } = await render(
        <Week visibleMonth="2026-11" onVisibleMonthChange={onVisibleMonthChange} />,
      )
      await user.click(nextButton())
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(heading()).toBe(monthLabel('2026-11'))
      await setProps({ visibleMonth: '2026-12' })
      expect(heading()).toBe(monthLabel('2026-12'))
      expect(rowStarts()[0]).toBe('2026-11-29')
    })

    it('keeps the month when onVisibleMonthChange cancels', async () => {
      const onVisibleMonthChange = vi.fn((_month: string, details: any) => details.cancel())
      const { user } = await render(<Week onVisibleMonthChange={onVisibleMonthChange} />)
      await user.click(nextButton())
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
      expect(heading()).toBe(monthLabel('2026-11'))
    })

    it('makes the Heading a polite atomic live region before it changes', async () => {
      const { user } = await render(<Week />)
      const head = screen.getByTestId('heading')
      expect(head).toHaveAttribute('aria-live', 'polite')
      expect(head).toHaveAttribute('aria-atomic', 'true')
      await user.click(nextButton())
      expect(screen.getByTestId('heading')).toBe(head)
      expect(head.textContent).toBe(monthLabel('2026-12'))
    })
  })

  describe('today', () => {
    it('marks the row holding today and its WeekNumber with data-current', async () => {
      await render(<Week today="2026-11-19" />)
      expect(row('2026-11-15')).toHaveAttribute('data-current')
      expect(weekNumber('2026-11-15')).toHaveAttribute('data-current')
      expect(rows().filter((element) => element.hasAttribute('data-current'))).toEqual([
        row('2026-11-15'),
      ])
      expect(row('2026-11-15')).toHaveAccessibleName(
        weekName('2026-11-15', '2026-11-21', 47, { words: ['current week'] }),
      )
    })

    it('reads the clock after mount without today', async () => {
      useMockedClock('2026-11-11T12:00:00Z')
      await render(<Week today={undefined} timeZone="UTC" />)
      await waitFor(() => expect(row('2026-11-08')).toHaveAttribute('data-current'))
      expect(cell('2026-11-11')).toHaveAttribute('aria-current', 'date')
    })

    it('renders no current week on the server without today', async () => {
      useMockedClock('2026-11-11T12:00:00Z')
      const { container } = await renderToString(
        <Week today={undefined} timeZone="UTC" defaultVisibleMonth="2026-11" />,
      )
      expect(container.querySelectorAll('tbody tr')).toHaveLength(5)
      expect(container.querySelectorAll('[data-current]')).toHaveLength(0)
      expect(container.querySelectorAll('[aria-current]')).toHaveLength(0)
    })
  })

  describe('forms', () => {
    it('renders a hidden date input with the name, the first day and the bounds as given', async () => {
      await render(
        <Week
          field={false}
          aria-label="Week"
          name="week"
          defaultValue="2026-11-11"
          min="2026-11-03"
          max="2026-12-20"
          required
        />,
      )
      const input = hiddenInput()
      expect(input).toHaveAttribute('name', 'week')
      expect(input).toHaveValue('2026-11-08')
      expect(input).toHaveAttribute('min', '2026-11-03')
      expect(input).toHaveAttribute('max', '2026-12-20')
      expect(input).toBeRequired()
      expect(input).toHaveAttribute('tabindex', '-1')
      expect(input).toHaveAttribute('aria-hidden', 'true')
      expect(document.querySelectorAll('input[type="date"]')).toHaveLength(1)
    })

    it('submits week= without a value', async () => {
      await render(<FormWeek />)
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['week', '']])
    })

    it('submits the first day of the chosen week', async () => {
      const { user } = await render(<FormWeek />)
      await user.click(cell('2026-11-18'))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['week', '2026-11-15'],
      ])
    })

    it('blocks an empty required submit and shows the valueMissing error until a week is chosen', async () => {
      const { user } = await render(<FormWeek required />)
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByTestId('submit'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
      await user.click(cell('2026-11-18'))
      await user.click(screen.getByTestId('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
    })

    it("restores defaultValue's first day on reset", async () => {
      const { user } = await render(<FormWeek defaultValue="2026-11-11" />)
      await user.click(cell('2026-11-24'))
      expect(hiddenInput()).toHaveValue('2026-11-22')
      await user.click(screen.getByTestId('reset'))
      await waitFor(() => expect(hiddenInput()).toHaveValue('2026-11-08'))
      expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
    })

    it.skipIf(isJSDOM)(
      'makes the hidden input rangeUnderflow for a defaultValue before min',
      async () => {
        await render(
          <form>
            <Week
              field={false}
              aria-label="Week"
              name="week"
              defaultValue="2026-11-01"
              min="2026-11-08"
            />
          </form>,
        )
        expect(hiddenInput()).toHaveValue('2026-11-01')
        expect(hiddenInput().validity.rangeUnderflow).toBe(true)
      },
    )
  })

  describe('Field', () => {
    it('sets data-dirty, data-filled and, once focus leaves the grid, data-touched', async () => {
      const { user } = await render(<Week nav={false} after fieldProps={{ name: 'week' }} />)
      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')
      await user.click(cell('2026-11-18'))
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')
      await user.click(screen.getByTestId('after'))
      expect(field).toHaveAttribute('data-touched')
    })

    it("passes the week's first day to the Field's validate", async () => {
      const validate = vi.fn(() => null)
      const { user } = await render(
        <Week fieldProps={{ name: 'week', validate, validationMode: 'onChange' }} />,
      )
      await user.click(cell('2026-11-18'))
      expect(validate).toHaveBeenCalled()
      expect((validate.mock.lastCall as any[])[0]).toBe('2026-11-15')
    })

    it('is disabled by a disabled Field', async () => {
      await render(<Week fieldProps={{ disabled: true }} />)
      expect(screen.getByTestId('root')).toHaveAttribute('aria-disabled', 'true')
      expect(row('2026-11-15')).toHaveAttribute('aria-disabled', 'true')
      expect(tabStops()).toEqual([])
    })

    it('takes the Field name over its own', async () => {
      await render(
        <form data-testid="form">
          <Week fieldProps={{ name: 'reporting' }} name="week" defaultValue="2026-11-11" />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['reporting', '2026-11-08'],
      ])
    })
  })

  describe('accessible name', () => {
    it("logs Calendar's name warning once, with WeekCalendar, for a calendar without a name", async () => {
      await expectOneWarning(async () => {
        await render(
          <WeekCalendar.Root locale="en-US" today={TODAY}>
            <WeekGrid />
          </WeekCalendar.Root>,
        )
      }, NAME_WARNING)
    })

    it('warns once for a WeekNumber outside a Row', async () => {
      await expectOneWarning(async () => {
        await render(
          <WeekCalendar.Root aria-label="Week" locale="en-US" today={TODAY}>
            <WeekCalendar.Heading />
            <WeekCalendar.Grid>
              {() => (
                <WeekCalendar.GridBody>
                  <tr>
                    <WeekCalendar.WeekNumber />
                  </tr>
                </WeekCalendar.GridBody>
              )}
            </WeekCalendar.Grid>
          </WeekCalendar.Root>,
        )
      }, NUMBER_OUTSIDE_ROW)
    })

    it('warns once for a Row outside a Grid', async () => {
      await expectOneWarning(async () => {
        await render(
          <WeekCalendar.Root aria-label="Week" locale="en-US" today={TODAY}>
            <table>
              <tbody>
                <WeekCalendar.Row value="2026-11-08">
                  <td>8</td>
                </WeekCalendar.Row>
              </tbody>
            </table>
          </WeekCalendar.Root>,
        )
      }, ROW_OUTSIDE_GRID)
    })

    it('does not warn for the fixture', async () => {
      await expect(async () => {
        await render(<Week defaultValue="2026-11-11" />)
        await wait(20)
      }).not.toWarnDev()
    })
  })

  describe('server', () => {
    it('renders the rows, their names and numbers, the grid label and the hidden input', async () => {
      const { container } = await renderToString(<Week name="week" defaultValue="2026-11-11" />)
      const table = container.querySelector('table')!
      const head = container.querySelector('h2')!
      expect(table).toHaveAttribute('role', 'grid')
      expect(head.id).not.toBe('')
      expect(table).toHaveAttribute('aria-labelledby', head.id)
      expect(
        Array.from(container.querySelectorAll('tbody tr')).map((element) =>
          element.getAttribute('data-value'),
        ),
      ).toEqual(US_NOVEMBER.map(([start]) => start))
      expect(container.querySelector('tbody tr[data-value="2026-11-08"]')).toHaveAttribute(
        'aria-label',
        weekName('2026-11-08', '2026-11-14', 46, { words: ['current week', 'selected'] }),
      )
      expect(
        Array.from(container.querySelectorAll('tbody th')).map((element) => element.textContent),
      ).toEqual(US_NOVEMBER.map(([, number]) => number))
      const input = container.querySelector<HTMLInputElement>('input[type="date"]')!
      expect(input).toHaveAttribute('name', 'week')
      expect(input).toHaveValue('2026-11-08')
    })

    it('hydrates without a warning or an error and equals the client render', async () => {
      const element = <Week name="week" defaultValue="2026-11-11" />
      const { container, hydrate } = await renderToString(element)
      const server = rowSnapshot(container)
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(rowSnapshot(container)).toEqual(server)
      const { container: client } = await render(element)
      expect(rowSnapshot(client)).toEqual(server)
    })
  })
})
