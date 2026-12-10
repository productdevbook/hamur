import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as YearCalendarModule from '@base-ui/react/year-calendar'
import * as MonthCalendarModule from '@base-ui/react/month-calendar'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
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
  nextButton,
  prevButton,
  rootElement,
  submitted,
  tabStops,
  warning,
  withoutFormatRange,
  yearName,
  yearPageFallback,
  yearPageName,
  yearText,
  spaced,
} from '../neutral/calendarUnitSuite'
import type { UnitCalendarProps } from '../neutral/calendarUnitSuite'
import { realWait, settle, useWarningClock } from '../neutral/timing'

const YearCalendar = (YearCalendarModule as Record<string, any>).YearCalendar
const MonthCalendar = (MonthCalendarModule as Record<string, any>).MonthCalendar
const ported = YearCalendar != null

function Years(props: Omit<UnitCalendarProps, 'ns' | 'unit'>) {
  return <UnitCalendar ns={YearCalendar} unit="year" {...props} />
}

const page = (first: string, last: string) => yearPageName('en-US', first, last)
const rowLengths = (grid: HTMLElement) =>
  Array.from(grid.querySelectorAll('tbody tr')).map((row) => row.querySelectorAll('td').length)

describe.skipIf(!ported)('<YearCalendar />', () => {
  const { render } = createRenderer()

  describe('markup', () => {
    it('names the grid with its page, 2020 – 2031, through the Heading', async () => {
      await render(<Years />)
      const grid = screen.getByRole('grid')
      expect(heading()).toBe(spaced(page('2020', '2031')))
      expect(grid).toHaveAttribute('aria-labelledby', screen.getByTestId('heading-0').id)
      expect(grid).toHaveAccessibleName(page('2020', '2031'))
    })

    it('renders three rows of four', async () => {
      await render(<Years />)
      expect(rowLengths(screen.getByRole('grid'))).toEqual([4, 4, 4])
      expect(cellValues()[0]).toBe('2020')
      expect(cellValues()[11]).toBe('2031')
    })

    it('names a cell with its year and carries it in data-value', async () => {
      await render(<Years />)
      expect(cell('2025').tagName).toBe('TD')
      expect(cell('2025')).toHaveAttribute('data-value', '2025')
      expect(cell('2025')).toHaveAccessibleName(yearName('en-US', '2025'))
    })

    it('shows the year in Year', async () => {
      await render(<Years />)
      const year = cell('2025').firstElementChild as HTMLElement
      expect(year.tagName).toBe('SPAN')
      expect(year.textContent).toBe(yearText('en-US', '2025'))
    })

    it('names the current year "{year}, current year" with aria-current', async () => {
      await render(<Years />)
      expect(cell('2026')).toHaveAttribute('aria-current', 'date')
      expect(cell('2026')).toHaveAttribute('data-current')
      expect(cell('2026')).toHaveAccessibleName(`${yearName('en-US', '2026')}, current year`)
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('adds the selected word to the selected year', async () => {
      await render(<Years rootProps={{ defaultValue: '2023' }} />)
      expect(cell('2023')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2023')).toHaveAccessibleName(`${yearName('en-US', '2023')}, selected`)
      expect(cell('2024')).toHaveAttribute('aria-selected', 'false')
    })

    it('marks the Root with data-view="year"', async () => {
      await render(<Years />)
      expect(screen.getByRole('group', { name: 'Period' })).toBe(rootElement())
      expect(rootElement()).toHaveAttribute('data-view', 'year')
    })

    it('gives exactly one cell tabindex="0"', async () => {
      await render(<Years />)
      expect(tabStops()).toEqual([cell('2026')])
      expect(allCells().filter((element) => element.tabIndex === -1)).toHaveLength(11)
    })

    it('names Prev and Next "Previous years" and "Next years"', async () => {
      await render(<Years />)
      expect(prevButton()).toHaveAccessibleName('Previous years')
      expect(nextButton()).toHaveAccessibleName('Next years')
    })
  })

  describeCalendarUnit({
    name: 'YearCalendar',
    unit: 'year',
    ns: YearCalendar,
    sample: { first: '2023', afterFirst: '2024', second: '2025', third: '2029' },
    current: '2026',
    away: {
      rootProps: {
        defaultVisibleYear: '2040',
        isYearDisabled: (year: string) => year === '2040',
      },
      stop: '2041',
    },
    maxBelowThird: '2028',
    disabledProp: 'isYearDisabled',
    visibleChange: 'onVisibleYearChange',
  })

  describe('keyboard', () => {
    it.each([
      { name: 'left to right', rtl: false, right: '{ArrowRight}', left: '{ArrowLeft}' },
      { name: 'right to left', rtl: true, right: '{ArrowLeft}', left: '{ArrowRight}' },
    ])('moves a year with the arrows in $name', async ({ rtl, right, left }) => {
      const calendar = <Years />
      const { user } = await render(
        rtl ? <DirectionProvider direction="rtl">{calendar}</DirectionProvider> : calendar,
      )

      await focusCell('2025')
      await user.keyboard(right)
      expect(cell('2026')).toHaveFocus()
      await user.keyboard(`${left}${left}`)
      expect(cell('2024')).toHaveFocus()
    })

    it('moves four years with ArrowDown and ArrowUp', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('{ArrowDown}')
      expect(cell('2029')).toHaveFocus()
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(cell('2021')).toHaveFocus()
    })

    it('pages to 2032 – 2043 with ArrowRight on 2031', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Years rootProps={{ onVisibleYearChange }} />)

      await focusCell('2031')
      await user.keyboard('{ArrowRight}')
      expect(calls(onVisibleYearChange)).toEqual([['2032', 'keyboard']])
      expect(heading()).toBe(spaced(page('2032', '2043')))
      await waitFor(() => expect(cell('2032')).toHaveFocus())
    })

    it('goes to the edges of the row with Home and End', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('{Home}')
      expect(cell('2024')).toHaveFocus()
      await user.keyboard('{End}')
      expect(cell('2027')).toHaveFocus()
    })

    it('goes to the enabled edges of the page with Ctrl+Home and Ctrl+End', async () => {
      const { user } = await render(<Years rootProps={{ min: '2022', max: '2029' }} />)

      await focusCell('2025')
      await user.keyboard('{Control>}{Home}{/Control}')
      expect(cell('2022')).toHaveFocus()
      await user.keyboard('{Control>}{End}{/Control}')
      expect(cell('2029')).toHaveFocus()
    })

    it('moves twelve years with PageDown', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('{PageDown}')
      expect(heading()).toBe(spaced(page('2032', '2043')))
      await waitFor(() => expect(cell('2037')).toHaveFocus())
    })

    it('moves 120 years with Shift+PageDown, by whole pages', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('{Shift>}{PageDown}{/Shift}')
      expect(heading()).toBe(spaced(page('2140', '2151')))
      await waitFor(() => expect(cell('2145')).toHaveFocus())
    })

    it('skips a disabled year', async () => {
      const { user } = await render(
        <Years rootProps={{ isYearDisabled: (year: string) => year === '2026' }} />,
      )

      await focusCell('2025')
      await user.keyboard('{ArrowRight}')
      expect(cell('2027')).toHaveFocus()
    })

    it('clamps a target at max', async () => {
      const { user } = await render(<Years rootProps={{ max: '2027' }} />)

      await focusCell('2025')
      await user.keyboard('{ArrowDown}')
      expect(cell('2027')).toHaveFocus()
    })

    it('focuses 10000 with ArrowRight on 9999', async () => {
      const { user } = await render(<Years rootProps={{ defaultVisibleYear: '9996' }} />)

      await focusCell('9999')
      await user.keyboard('{ArrowRight}')
      expect(cell('10000')).toHaveFocus()
      expect(cell('10000')).toHaveAccessibleName(yearName('en-US', '10000'))
    })

    it('stays on 0001 with ArrowLeft', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(
        <Years rootProps={{ defaultVisibleYear: '0001', onVisibleYearChange }} />,
      )

      await focusCell('0001')
      await user.keyboard('{ArrowLeft}')
      expect(cell('0001')).toHaveFocus()
      expect(onVisibleYearChange).not.toHaveBeenCalled()
    })

    it('does nothing with Ctrl, Alt or Meta and a key other than Home and End', async () => {
      const onVisibleYearChange = vi.fn()
      const { user } = await render(<Years rootProps={{ onVisibleYearChange }} />)

      await focusCell('2025')
      await user.keyboard('{Control>}{ArrowRight}{/Control}')
      await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
      await user.keyboard('{Meta>}{ArrowRight}{/Meta}')
      await user.keyboard('{Control>}{PageDown}{/Control}')
      expect(cell('2025')).toHaveFocus()
      expect(onVisibleYearChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}')
      expect(cell('2026')).toHaveFocus()
    })
  })

  describe('typeahead', () => {
    it('focuses 2015 with 2, 0, 1, 5 and pages to it', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('2015')
      expect(heading()).toBe(spaced(page('2008', '2019')))
      await waitFor(() => expect(cell('2015')).toHaveFocus())
    })

    it('reads Arabic-Indic digits the same way', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('٢٠١٥')
      await waitFor(() => expect(cell('2015')).toHaveFocus())
    })

    it('focuses nothing with 2, 0, then 1 after 500 ms', async () => {
      const { user } = await render(<Years />)

      await focusCell('2025')
      await user.keyboard('20')
      await realWait(TYPEAHEAD_RESET)
      await user.keyboard('1')
      expect(cell('2025')).toHaveFocus()
      expect(heading()).toBe(spaced(page('2020', '2031')))
    })

    it('moves nothing for a typed year past max', async () => {
      const { user } = await render(<Years rootProps={{ max: '2030' }} />)

      await focusCell('2025')
      await user.keyboard('2031')
      expect(cell('2025')).toHaveFocus()
    })

    it('does nothing with letters', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Years rootProps={{ onHighlightChange }} />)

      await focusCell('2025')
      onHighlightChange.mockClear()
      await user.keyboard('a')
      expect(cell('2025')).toHaveFocus()
      expect(onHighlightChange).not.toHaveBeenCalled()
    })
  })

  describe('pages', () => {
    it('opens on 2020 – 2031 for the value 2026', async () => {
      await render(<Years rootProps={{ defaultValue: '2026', today: '2043-05-01' }} />)
      expect(heading()).toBe(spaced(page('2020', '2031')))
    })

    it('opens on the decade of today without a value', async () => {
      await render(<Years rootProps={{ today: '2043-05-01' }} />)
      expect(heading()).toBe(spaced(page('2040', '2051')))
      expect(cell('2043')).toHaveAttribute('aria-current', 'date')
    })

    it('opens on 2015 – 2026 with max="2026"', async () => {
      await render(<Years rootProps={{ max: '2026' }} />)
      expect(heading()).toBe(spaced(page('2015', '2026')))
      expect(cellValues().at(-1)).toBe('2026')
    })

    it('opens on 2020 – 2031 from 2020 with min="2020" and max="2024"', async () => {
      await render(<Years rootProps={{ min: '2020', max: '2024' }} />)
      expect(heading()).toBe(spaced(page('2020', '2031')))
      expect(cellValues()[0]).toBe('2020')
    })

    it("opens on 0001 – 0012 for the value '0005'", async () => {
      await render(<Years rootProps={{ defaultValue: '0005' }} />)
      expect(cellValues()[0]).toBe('0001')
      expect(cellValues().at(-1)).toBe('0012')
      expect(heading()).toBe(spaced(page('0001', '0012')))
    })

    it('renders four rows of five with yearsPerPage={20} and columns={5}', async () => {
      await render(<Years rootProps={{ yearsPerPage: 20, columns: 5 }} />)
      expect(rowLengths(screen.getByRole('grid'))).toEqual([5, 5, 5, 5])
      expect(heading()).toBe(spaced(page('2020', '2039')))
    })

    it('shows 2023 – 2034 for a controlled visibleYear of 2023', async () => {
      await render(<Years rootProps={{ visibleYear: '2023' }} />)
      expect(heading()).toBe(spaced(page('2023', '2034')))
      expect(cellValues()[0]).toBe('2023')
    })

    it('moves twelve years with Prev and Next, reporting pointer, and keeps the page when canceled', async () => {
      const onVisibleYearChange = vi.fn()
      const { user, setProps } = await render(<Years rootProps={{ onVisibleYearChange }} />)

      await user.click(nextButton())
      expect(heading()).toBe(spaced(page('2032', '2043')))
      await user.click(prevButton())
      expect(heading()).toBe(spaced(page('2020', '2031')))
      expect(calls(onVisibleYearChange)).toEqual([
        ['2032', 'pointer'],
        ['2020', 'pointer'],
      ])

      const cancel = vi.fn((_year: string, details: { cancel(): void }) => details.cancel())
      await setProps({ rootProps: { onVisibleYearChange: cancel } })
      await user.click(nextButton())
      expect(cancel).toHaveBeenCalledTimes(1)
      expect(heading()).toBe(spaced(page('2020', '2031')))
    })
  })

  describe('bounds', () => {
    it('disables 1989 with min="1990"', async () => {
      await render(<Years rootProps={{ min: '1990', defaultVisibleYear: '1980' }} />)
      expect(cell('1989')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('1990')).not.toHaveAttribute('aria-disabled')
    })

    it('keeps 1990 enabled with min="1990-06-01"', async () => {
      await render(<Years rootProps={{ min: '1990-06-01', defaultVisibleYear: '1980' }} />)
      expect(cell('1989')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('1990')).not.toHaveAttribute('aria-disabled')
    })

    it.each([{ max: '2026' }, { max: '2026-01-01' }])(
      'keeps 2026 enabled and disables 2027 with max="$max"',
      async ({ max }) => {
        await render(<Years rootProps={{ max, defaultVisibleYear: '2020' }} />)
        expect(cell('2026')).not.toHaveAttribute('aria-disabled')
        expect(cell('2027')).toHaveAttribute('aria-disabled', 'true')
      },
    )

    it('disables the years isYearDisabled rejects and does not select them', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Years rootProps={{ onValueChange, isYearDisabled: (year: string) => year === '2027' }} />,
      )

      expect(cell('2027')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2027')).not.toHaveAttribute('aria-selected')
      await user.click(cell('2027'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('lets a year isYearUnavailable rejects hold focus but not be selected', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Years
          rootProps={{ onValueChange, isYearUnavailable: (year: string) => year === '2027' }}
        />,
      )

      expect(cell('2027')).toHaveAttribute('data-unavailable')
      expect(cell('2027')).toHaveAccessibleName(`${yearName('en-US', '2027')}, unavailable`)
      await focusCell('2026')
      await user.keyboard('{ArrowRight}')
      expect(cell('2027')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('disables every cell of 2020 – 2031 with min="2040" and leaves focus without looping', async () => {
      const { user } = await render(<Years rootProps={{ min: '2040', visibleYear: '2020' }} />)

      expect(allCells().every((element) => element.getAttribute('aria-disabled') === 'true')).toBe(
        true,
      )
      await focusCell('2025')
      await user.keyboard('{ArrowLeft}{ArrowUp}{Home}{Control>}{Home}{/Control}')
      expect(cell('2025')).toHaveFocus()
      expect(heading()).toBe(spaced(page('2020', '2031')))
    })
  })

  describe('values', () => {
    it("selects '2026'", async () => {
      await render(<Years rootProps={{ defaultValue: '2026' }} />)
      expect(cell('2026')).toHaveAttribute('aria-selected', 'true')
    })

    it("warns for '26' and ignores it", async () => {
      await expect(async () => {
        await render(<Years rootProps={{ defaultValue: '26' }} />)
        await realWait(50)
      }).toWarnDev(warning('YearCalendar', 'value', '26'))
      expect(document.querySelectorAll('[role="gridcell"][aria-selected="true"]')).toHaveLength(0)
      expect(rootElement()).toHaveAttribute('data-empty')
    })

    it("takes '0999' and shows 999 in its Year", async () => {
      await render(<Years rootProps={{ defaultValue: '0999' }} />)
      expect(cell('0999')).toHaveAttribute('aria-selected', 'true')
      expect(cell('0999').firstElementChild?.textContent).toBe(yearText('en-US', '0999'))
    })

    it('warns for a runtime number and reads it as its year string', async () => {
      await expect(async () => {
        await render(<Years rootProps={{ defaultValue: 2026 }} />)
        await realWait(50)
      }).toWarnDev(warning('YearCalendar', 'value', '2026'))
      expect(cell('2026')).toHaveAttribute('aria-selected', 'true')
    })

    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Years rootProps={{ value: '2023', onValueChange }} />,
      )

      await user.click(cell('2025'))
      expect(calls(onValueChange)).toEqual([['2025', 'pointer']])
      expect(cell('2023')).toHaveAttribute('aria-selected', 'true')
      await setProps({ rootProps: { value: '2025', onValueChange } })
      expect(cell('2025')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2023')).toHaveAttribute('aria-selected', 'false')
    })

    it('keeps the value when a change is canceled', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Years rootProps={{ defaultValue: '2023', onValueChange }} />)

      await user.click(cell('2025'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(cell('2023')).toHaveAttribute('aria-selected', 'true')
    })
  })

  describe('forms', () => {
    it('renders a hidden input type="number" with step, min, max, name and value', async () => {
      await render(
        <Years rootProps={{ name: 'year', defaultValue: '2026', min: '1990', max: '2030' }} />,
      )
      const input = document.querySelector('input[name="year"]') as HTMLInputElement
      expect(input).toHaveAttribute('type', 'number')
      expect(input).toHaveAttribute('step', '1')
      expect(input).toHaveAttribute('min', '1990')
      expect(input).toHaveAttribute('max', '2030')
      expect(input).toHaveAttribute('aria-hidden', 'true')
      expect(input.value).toBe('2026')
    })

    it("submits '0999' as written", async () => {
      await render(
        <form data-testid="form">
          <Years rootProps={{ name: 'year', defaultValue: '0999' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['year', '0999']])
    })

    it('fails valueMissing while required and empty', async () => {
      const { user } = await render(<Years rootProps={{ name: 'year', required: true }} />)
      const input = document.querySelector('input[name="year"]') as HTMLInputElement
      expect(input.validity.valueMissing).toBe(true)

      await user.click(cell('2025'))
      expect(input.validity.valueMissing).toBe(false)
    })

    it('submits one entry per year with multiple', async () => {
      await render(
        <form data-testid="form">
          <Years rootProps={{ name: 'years', multiple: true, defaultValue: ['2025', '2023'] }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['years', '2023'],
        ['years', '2025'],
      ])
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Years rootProps={{ name: 'year', defaultValue: '2026' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await user.click(cell('2023'))
      expect(submitted(form)).toEqual([['year', '2023']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['year', '2026']])
    })

    it("gives '2026' to Field's validate", async () => {
      const validate = vi.fn(() => null)
      const { user } = await render(
        <Field.Root name="year" validate={validate} validationMode="onBlur">
          <Field.Label>Graduation year</Field.Label>
          <Years nav={false} after rootProps={{ 'aria-label': undefined }} />
        </Field.Root>,
      )

      await user.click(cell('2026'))
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect((validate.mock.calls.at(-1) as unknown[])[0]).toBe('2026')
    })
  })

  describe('labels and locales', () => {
    it('names 2025, not its Buddhist year, and heads the Gregorian page in th-TH', async () => {
      await render(<Years rootProps={{ locale: 'th-TH' }} />)
      expect(cell('2025')).toHaveAccessibleName(yearName('th-TH', '2025'))
      expect(cell('2025').getAttribute('aria-label')).toContain('2025')
      expect(heading()).toBe(spaced(yearPageName('th-TH', '2020', '2031')))
    })

    it('names a cell in Persian digits in fa-IR', async () => {
      await render(<Years rootProps={{ locale: 'fa-IR' }} />)
      expect(cell('2025')).toHaveAccessibleName(yearName('fa-IR', '2025'))
      expect(cell('2025').getAttribute('aria-label')).not.toContain('2025')
    })

    it('writes the Year in Arabic-Indic digits in ar-EG', async () => {
      await render(<Years rootProps={{ locale: 'ar-EG' }} />)
      expect(cell('2026').firstElementChild?.textContent).toBe(yearText('ar-EG', '2026'))
      expect(cell('2026').firstElementChild?.textContent).not.toBe('2026')
    })

    it('names a cell with the year suffix of ja-JP', async () => {
      await render(<Years rootProps={{ locale: 'ja-JP' }} />)
      expect(cell('2025')).toHaveAccessibleName(yearName('ja-JP', '2025'))
      expect(yearName('ja-JP', '2025')).not.toBe('2025')
    })

    it('heads the page "2020 – 2031" without formatRange', async () => {
      await withoutFormatRange(async () => {
        await render(<Years />)
        expect(heading()).toBe(spaced(yearPageFallback('en-US', '2020', '2031')))
      })
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it("warns for '26'", async () => {
      await expect(async () => {
        await render(<Years rootProps={{ defaultValue: '26' }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearCalendar', 'value', '26'))
    })

    it('warns for columns={5} with yearsPerPage={12}', async () => {
      await expect(async () => {
        await render(<Years rootProps={{ columns: 5, yearsPerPage: 12 }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearCalendar', 'columns', '5'))
    })

    it('warns for yearsPerPage={0} and reads it as 12', async () => {
      await expect(async () => {
        await render(<Years rootProps={{ yearsPerPage: 0 }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearCalendar', 'yearsPerPage', '0'))
      expect(allCells()).toHaveLength(12)
    })

    it('warns for a MonthGrid inside it', async () => {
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
        await render(<Years rootProps={{ value: '2026' }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearCalendar', 'onValueChange'))
    })
  })
})
