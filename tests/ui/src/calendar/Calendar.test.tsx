import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Calendar } from '@base-ui/react/calendar'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of Calendar. Upstream has no Calendar, so this file is the spec
 * (`docs/design/log/calendar.md`, and the checklist of `calendar-w3c.md` section 7, whose ids
 * the titles name): it is written once in the neutral form and runs on every adapter and on the
 * React mirror. Every test pins `locale` and `today`, so nothing depends on the clock or the
 * machine's locale.
 */

const TODAY = '2026-11-07'

function Dates(props: {
  rootProps?: Record<string, any>
  months?: number
  nav?: boolean
  headings?: boolean
  after?: boolean
}) {
  const { rootProps = {}, months = 1, nav = true, headings = true, after = false } = props
  return (
    <div>
      <Calendar.Root aria-label="Date" locale="en-US" today={TODAY} {...rootProps}>
        {nav ? <Calendar.PrevButton /> : null}
        {nav ? <Calendar.NextButton /> : null}
        {Array.from({ length: months }, (_, offset) => (
          <div key={offset}>
            {headings ? (
              <Calendar.Heading offset={offset} data-testid={`heading-${offset}`} />
            ) : null}
            <Calendar.Grid offset={offset}>
              {(grid: any) => (
                <>
                  <Calendar.GridHeader>
                    <Calendar.GridRow>
                      {grid.weekdays.map((weekday: any) => (
                        <Calendar.HeaderCell key={weekday.index} weekday={weekday.index} />
                      ))}
                    </Calendar.GridRow>
                  </Calendar.GridHeader>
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
                </>
              )}
            </Calendar.Grid>
          </div>
        ))}
      </Calendar.Root>
      {after ? <button type="button">after</button> : null}
    </div>
  )
}

/** The focus holder of a date: its gridcell (a hidden duplicate in another month is skipped). */
function cell(date: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${date}"]:not([aria-hidden])`,
  )
  if (!found) {
    throw new Error(`No visible cell for ${date}`)
  }
  return found
}

const allCells = () => Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"]'))
const heading = (offset = 0) =>
  screen.getByTestId(`heading-${offset}`).textContent?.replace(/\s+/g, ' ') ?? ''
const grids = () => screen.getAllByRole('grid')
const bodyRows = (grid: HTMLElement) => grid.querySelectorAll('tbody tr').length
const tabStops = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"][tabindex="0"]'))
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())
const prevButton = () => screen.getByRole('button', { name: 'Previous month' })
const nextButton = () => screen.getByRole('button', { name: 'Next month' })

async function focusCell(date: string) {
  await act(() => cell(date).focus())
  expect(cell(date)).toHaveFocus()
}

describe('<Calendar />', () => {
  const { render } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders a group with the root label', async () => {
      await render(<Dates />)
      expect(screen.getByRole('group', { name: 'Date' })).not.toBe(null)
    })

    it('C-ARIA-1: renders a grid of rows that hold only gridcells and columnheaders', async () => {
      await render(<Dates />)
      const grid = screen.getByRole('grid')
      expect(grid.tagName).toBe('TABLE')
      const rows = Array.from(grid.querySelectorAll('tr'))
      expect(rows.length).toBe(6)
      for (const row of rows) {
        expect(['THEAD', 'TBODY']).toContain(row.parentElement?.tagName)
        for (const child of Array.from(row.children)) {
          expect(['TH', 'TD']).toContain(child.tagName)
        }
      }
      expect(grid.querySelectorAll('td:not([role="gridcell"])')).toHaveLength(0)
    })

    it('C-ARIA-2: names the grid with its Heading, which is a polite atomic live region (C-STAT-1)', async () => {
      await render(<Dates />)
      const head = screen.getByTestId('heading-0')
      expect(head.tagName).toBe('H2')
      expect(head).toHaveAttribute('aria-live', 'polite')
      expect(head).toHaveAttribute('aria-atomic', 'true')
      expect(head.id).not.toBe('')
      expect(screen.getByRole('grid')).toHaveAttribute('aria-labelledby', head.id)
      expect(screen.getByRole('grid')).toHaveAccessibleName('November 2026')
    })

    it('C-ARIA-2: names the grid with the month when no Heading is rendered', async () => {
      await render(<Dates headings={false} />)
      expect(screen.queryByRole('heading')).toBe(null)
      expect(screen.getByRole('grid')).toHaveAccessibleName('November 2026')
    })

    it.each([
      { name: 'single', multiple: false, expected: null },
      { name: 'multiple', multiple: true, expected: 'true' },
    ])(
      'C-ARIA-7: sets aria-multiselectable only when multiple ($name)',
      async ({ multiple, expected }) => {
        await render(<Dates rootProps={{ multiple }} />)
        expect(screen.getByRole('grid').getAttribute('aria-multiselectable')).toBe(expected)
      },
    )

    it('C-ARIA-3, C-NAME-3: renders column headers with the short name as text and the long name as their name', async () => {
      await render(<Dates />)
      const headers = screen.getAllByRole('columnheader')
      expect(headers.map((header) => header.textContent)).toEqual([
        'Sun',
        'Mon',
        'Tue',
        'Wed',
        'Thu',
        'Fri',
        'Sat',
      ])
      expect(headers[0]).toHaveAccessibleName('Sunday')
      expect(headers[0]).toHaveAttribute('abbr', 'Sunday')
      expect(headers[0]).toHaveAttribute('scope', 'col')
      expect(headers.every((header) => !header.hasAttribute('tabindex'))).toBe(true)
    })

    it('C-ARIA-5: makes the gridcell the focus holder with a presentational Day inside', async () => {
      const { user } = await render(<Dates nav={false} />)
      const today = cell('2026-11-07')
      expect(today.tagName).toBe('TD')
      expect(today.querySelector('button, [role], [tabindex]')).toBe(null)
      const dayPart = today.firstElementChild as HTMLElement
      expect(dayPart.tagName).toBe('SPAN')
      expect(dayPart.textContent).toBe('7')

      await user.tab()
      expect(today).toHaveFocus()
    })

    it('mirrors the state attributes of the cell on the Day', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-20' }} />)
      const dayPart = cell('2026-11-20').firstElementChild as HTMLElement
      expect(cell('2026-11-20')).toHaveAttribute('data-selected')
      expect(dayPart).toHaveAttribute('data-selected')
      expect(cell('2026-11-07').firstElementChild).toHaveAttribute('data-today')
    })

    it('C-ARIA-7, C-ARIA-8: sets aria-selected true on the selected cell and false on every other selectable cell', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-20' }} />)
      expect(cell('2026-11-20')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-11-21')).toHaveAttribute('aria-selected', 'false')
      expect(cell('2026-12-01')).toHaveAttribute('aria-selected', 'false')
      expect(
        allCells().filter((element) => element.getAttribute('aria-selected') === 'true'),
      ).toEqual([cell('2026-11-20')])
    })

    it('C-ARIA-9: omits aria-selected on disabled and unavailable cells', async () => {
      await render(
        <Dates
          rootProps={{
            min: '2026-11-03',
            isDateDisabled: (date: string) => date === '2026-11-12',
            isDateUnavailable: (date: string) => date === '2026-11-13',
          }}
        />,
      )
      expect(cell('2026-11-02')).not.toHaveAttribute('aria-selected')
      expect(cell('2026-11-12')).not.toHaveAttribute('aria-selected')
      expect(cell('2026-11-13')).not.toHaveAttribute('aria-selected')
      expect(cell('2026-11-14')).toHaveAttribute('aria-selected', 'false')
    })

    it('C-ARIA-10: marks only today’s cell with aria-current="date"', async () => {
      await render(<Dates />)
      expect(cell('2026-11-07')).toHaveAttribute('aria-current', 'date')
      expect(cell('2026-11-07')).toHaveAttribute('data-today')
      expect(cell('2026-11-08')).not.toHaveAttribute('aria-current')
      expect(cell('2026-11-08')).not.toHaveAttribute('data-today')
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(1)
    })

    it('C-ARIA-10: does not mark an outside-month cell of today with aria-current', async () => {
      await render(<Dates rootProps={{ today: '2026-12-02', defaultVisibleMonth: '2026-11' }} />)
      expect(cell('2026-12-02')).toHaveAttribute('data-outside-month')
      expect(cell('2026-12-02')).not.toHaveAttribute('aria-current')
      expect(document.querySelectorAll('[aria-current]')).toHaveLength(0)
    })

    it('shows the day number and carries the ISO date', async () => {
      await render(<Dates />)
      expect(cell('2026-11-07').textContent).toBe('7')
      expect(cell('2026-11-07')).toHaveAttribute('data-value', '2026-11-07')
    })

    it.each([
      { name: 'today', props: {}, date: '2026-11-07', label: 'Saturday, November 7, 2026, today' },
      {
        name: 'a selected day',
        props: { defaultValue: '2026-11-20' },
        date: '2026-11-20',
        label: 'Friday, November 20, 2026, selected',
      },
      {
        name: 'today when selected',
        props: { defaultValue: '2026-11-07' },
        date: '2026-11-07',
        label: 'Saturday, November 7, 2026, today, selected',
      },
      {
        name: 'an unavailable day',
        props: { isDateUnavailable: (date: string) => date === '2026-11-12' },
        date: '2026-11-12',
        label: 'Thursday, November 12, 2026, unavailable',
      },
      { name: 'a plain day', props: {}, date: '2026-11-09', label: 'Monday, November 9, 2026' },
    ])(
      'C-NAME-1: names $name with the full date, the weekday and its state in en-US',
      async ({ props, date, label }) => {
        await render(<Dates rootProps={props} />)
        expect(screen.getByRole('gridcell', { name: label })).toBe(cell(date))
      },
    )

    it('C-NAME-1: names the cells with the locale’s full date in de-DE', async () => {
      await render(<Dates rootProps={{ locale: 'de-DE', defaultValue: '2026-11-09' }} />)
      expect(cell('2026-11-07')).toHaveAccessibleName('Samstag, 7. November 2026, today')
      expect(cell('2026-11-09')).toHaveAccessibleName('Montag, 9. November 2026, selected')
    })

    it('C-NAME-1: puts the visible day number in the name', async () => {
      await render(<Dates rootProps={{ locale: 'ar-EG' }} />)
      expect(cell('2026-11-07').textContent).toBe('٧')
      expect(cell('2026-11-07').getAttribute('aria-label')).toContain('٧')
    })

    it('takes the words it adds from labels', async () => {
      await render(
        <Dates
          rootProps={{
            locale: 'de-DE',
            labels: {
              today: 'heute',
              previousMonth: 'Vorheriger Monat',
              nextMonth: 'Nächster Monat',
            },
          }}
        />,
      )
      expect(cell('2026-11-07')).toHaveAccessibleName('Samstag, 7. November 2026, heute')
      expect(screen.getByRole('button', { name: 'Vorheriger Monat' })).not.toBe(null)
      expect(screen.getByRole('button', { name: 'Nächster Monat' })).not.toBe(null)
    })

    it('marks weekend and outside days with data attributes', async () => {
      await render(<Dates />)
      expect(cell('2026-11-07')).toHaveAttribute('data-weekend')
      expect(cell('2026-11-09')).not.toHaveAttribute('data-weekend')
      expect(cell('2026-12-01')).toHaveAttribute('data-outside-month')
      expect(cell('2026-11-30')).not.toHaveAttribute('data-outside-month')
    })

    it('C-VIS-3: distinguishes focus (data-highlighted) from selection (data-selected)', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-20' }} />)
      await focusCell('2026-11-09')
      expect(cell('2026-11-09')).toHaveAttribute('data-highlighted')
      expect(cell('2026-11-09')).not.toHaveAttribute('data-selected')
      expect(cell('2026-11-20')).toHaveAttribute('data-selected')
      expect(cell('2026-11-20')).not.toHaveAttribute('data-highlighted')
    })

    it('C-ARIA-14: sets no aria-roledescription', async () => {
      await render(<Dates rootProps={{ multiple: true }} />)
      expect(document.querySelectorAll('[aria-roledescription]')).toHaveLength(0)
    })

    it('replaces the heading text with its children', async () => {
      await render(
        <Calendar.Root aria-label="Date" locale="en-US" today={TODAY}>
          <Calendar.Heading>Pick a day</Calendar.Heading>
        </Calendar.Root>,
      )
      expect(screen.getByRole('heading').textContent).toBe('Pick a day')
    })
  })

  describe('prop: value / defaultValue', () => {
    it('is uncontrolled with defaultValue and updates on click', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2026-11-03' }} />)
      expect(cell('2026-11-03')).toHaveAttribute('data-selected')

      await user.click(cell('2026-11-09'))
      expect(cell('2026-11-09')).toHaveAttribute('data-selected')
      expect(cell('2026-11-03')).not.toHaveAttribute('data-selected')
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Dates rootProps={{ value: '2026-11-03', onValueChange }} />,
      )

      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-09')
      expect(cell('2026-11-03')).toHaveAttribute('data-selected')
      expect(cell('2026-11-09')).not.toHaveAttribute('data-selected')

      await setProps({ rootProps: { value: '2026-11-09', onValueChange } })
      expect(cell('2026-11-09')).toHaveAttribute('data-selected')
      expect(cell('2026-11-03')).not.toHaveAttribute('data-selected')
    })

    it('selects nothing by default and marks the root empty', async () => {
      await render(<Dates />)
      expect(document.querySelectorAll('[role="gridcell"][data-selected]')).toHaveLength(0)
      expect(screen.getByRole('group')).toHaveAttribute('data-empty')
    })

    it('starts on the month of the selection', async () => {
      await render(<Dates rootProps={{ defaultValue: '2027-03-15' }} />)
      expect(heading()).toBe('March 2027')
      expect(cell('2027-03-15')).toHaveAttribute('data-selected')
    })
  })

  describe('prop: onValueChange', () => {
    it('reports the date and a pointer reason on click', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-09')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    })

    it.each([{ key: '{Enter}' }, { key: ' ' }])(
      'C-KBD-1: reports a keyboard reason when $key presses the focused cell',
      async ({ key }) => {
        const onValueChange = vi.fn()
        const { user } = await render(<Dates rootProps={{ onValueChange }} />)

        await focusCell('2026-11-09')
        expect(onValueChange).not.toHaveBeenCalled()
        await user.keyboard(key)
        expect(onValueChange).toHaveBeenCalledTimes(1)
        expect(onValueChange.mock.calls[0][0]).toBe('2026-11-09')
        expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
        expect(cell('2026-11-09')).toHaveAttribute('data-selected')
      },
    )

    it('C-KBD-7: selects on click, not on pointer down', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange }} />)

      await fireEvent.pointerDown(cell('2026-11-09'))
      await fireEvent.mouseDown(cell('2026-11-09'))
      expect(onValueChange).not.toHaveBeenCalled()
      await fireEvent.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('does not update an uncontrolled calendar when the change is canceled', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-03', onValueChange }} />,
      )

      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(cell('2026-11-03')).toHaveAttribute('data-selected')
      expect(cell('2026-11-09')).not.toHaveAttribute('data-selected')
    })

    it('deselects the selected day when it is pressed again and reports null', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-09'))
      expect(cell('2026-11-09')).toHaveAttribute('data-selected')
      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(onValueChange.mock.calls[1][0]).toBe(null)
      expect(cell('2026-11-09')).not.toHaveAttribute('data-selected')
    })

    it('keeps the selected day with disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ onValueChange, disallowEmptySelection: true }} />,
      )

      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await user.click(cell('2026-11-09'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(cell('2026-11-09')).toHaveAttribute('data-selected')
    })

    it('selects an outside day and shows its month', async () => {
      const onValueChange = vi.fn()
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange, onVisibleMonthChange }} />)
      expect(cell('2026-12-02')).toHaveAttribute('data-outside-month')

      await user.click(cell('2026-12-02'))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-12-02')
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(heading()).toBe('December 2026')
      expect(cell('2026-12-02')).not.toHaveAttribute('data-outside-month')
    })
  })

  describe('prop: multiple', () => {
    it('toggles dates on click and reports them in ascending order', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ multiple: true, onValueChange }} />)

      await user.click(cell('2026-11-20'))
      await user.click(cell('2026-11-03'))
      expect(onValueChange.mock.calls[0][0]).toEqual(['2026-11-20'])
      expect(onValueChange.mock.calls[1][0]).toEqual(['2026-11-03', '2026-11-20'])
      expect(cell('2026-11-03')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-11-20')).toHaveAttribute('aria-selected', 'true')

      await user.click(cell('2026-11-20'))
      expect(onValueChange.mock.calls[2][0]).toEqual(['2026-11-03'])
      expect(cell('2026-11-20')).toHaveAttribute('aria-selected', 'false')
      expect(screen.getByRole('group')).toHaveAttribute('data-multiple')
    })

    it('keeps a controlled list until the prop changes', async () => {
      const onValueChange = vi.fn()
      const { user, setProps } = await render(
        <Dates rootProps={{ multiple: true, value: ['2026-11-03'], onValueChange }} />,
      )

      await user.click(cell('2026-11-05'))
      expect(onValueChange.mock.calls[0][0]).toEqual(['2026-11-03', '2026-11-05'])
      expect(cell('2026-11-05')).not.toHaveAttribute('data-selected')

      await setProps({
        rootProps: { multiple: true, value: ['2026-11-03', '2026-11-05'], onValueChange },
      })
      expect(cell('2026-11-05')).toHaveAttribute('data-selected')
    })

    it('does not select more than maxSelected dates', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ multiple: true, maxSelected: 2, onValueChange }} />,
      )

      await user.click(cell('2026-11-03'))
      await user.click(cell('2026-11-04'))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      await user.click(cell('2026-11-05'))
      expect(onValueChange).toHaveBeenCalledTimes(2)
      expect(cell('2026-11-05')).not.toHaveAttribute('data-selected')

      // Deselecting one makes room again.
      await user.click(cell('2026-11-03'))
      await user.click(cell('2026-11-05'))
      expect(onValueChange.mock.calls[3][0]).toEqual(['2026-11-04', '2026-11-05'])
    })

    it('does not deselect the last date with disallowEmptySelection', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates
          rootProps={{
            multiple: true,
            defaultValue: ['2026-11-03', '2026-11-04'],
            disallowEmptySelection: true,
            onValueChange,
          }}
        />,
      )

      await user.click(cell('2026-11-03'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await user.click(cell('2026-11-04'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(cell('2026-11-04')).toHaveAttribute('data-selected')
    })
  })

  describe('keyboard navigation', () => {
    it.each([
      { name: 'ArrowRight', key: '{ArrowRight}', to: '2026-11-12', firstDayOfWeek: undefined },
      { name: 'ArrowLeft', key: '{ArrowLeft}', to: '2026-11-10', firstDayOfWeek: undefined },
      { name: 'ArrowDown', key: '{ArrowDown}', to: '2026-11-18', firstDayOfWeek: undefined },
      { name: 'ArrowUp', key: '{ArrowUp}', to: '2026-11-04', firstDayOfWeek: undefined },
      { name: 'Home (Sunday first)', key: '{Home}', to: '2026-11-08', firstDayOfWeek: 0 },
      { name: 'End (Sunday first)', key: '{End}', to: '2026-11-14', firstDayOfWeek: 0 },
      { name: 'Home (Monday first)', key: '{Home}', to: '2026-11-09', firstDayOfWeek: 1 },
      { name: 'End (Monday first)', key: '{End}', to: '2026-11-15', firstDayOfWeek: 1 },
    ])(
      'C-KBD-1: $name moves focus from Wednesday 2026-11-11 to $to',
      async ({ key, to, firstDayOfWeek }) => {
        const onValueChange = vi.fn()
        const onVisibleMonthChange = vi.fn()
        const { user } = await render(
          <Dates rootProps={{ firstDayOfWeek, onValueChange, onVisibleMonthChange }} />,
        )

        await focusCell('2026-11-11')
        await user.keyboard(key)
        expect(cell(to)).toHaveFocus()
        expect(cell(to)).toHaveAttribute('data-highlighted')
        expect(cell('2026-11-11')).not.toHaveAttribute('data-highlighted')
        expect(tabStops()).toEqual([cell(to)])
        expect(onValueChange).not.toHaveBeenCalled()
        expect(onVisibleMonthChange).not.toHaveBeenCalled()
      },
    )

    it.each([
      { name: 'PageDown', key: '{PageDown}', from: '2026-11-11', to: '2026-12-11' },
      { name: 'PageUp', key: '{PageUp}', from: '2026-11-11', to: '2026-10-11' },
      {
        name: 'Shift+PageDown',
        key: '{Shift>}{PageDown}{/Shift}',
        from: '2026-11-11',
        to: '2027-11-11',
      },
      {
        name: 'Shift+PageUp',
        key: '{Shift>}{PageUp}{/Shift}',
        from: '2026-11-11',
        to: '2025-11-11',
      },
      {
        name: 'PageDown from Jan 31 to the last day of February',
        key: '{PageDown}',
        from: '2026-01-31',
        to: '2026-02-28',
      },
      {
        name: 'PageDown from Jan 31 to Feb 29 in a leap year',
        key: '{PageDown}',
        from: '2028-01-31',
        to: '2028-02-29',
      },
      {
        name: 'PageUp from Mar 31 to the last day of February',
        key: '{PageUp}',
        from: '2026-03-31',
        to: '2026-02-28',
      },
      {
        name: 'Shift+PageDown from Feb 29 to Feb 28',
        key: '{Shift>}{PageDown}{/Shift}',
        from: '2028-02-29',
        to: '2029-02-28',
      },
      {
        name: 'Shift+PageUp from Feb 29 to Feb 28',
        key: '{Shift>}{PageUp}{/Shift}',
        from: '2028-02-29',
        to: '2027-02-28',
      },
    ])('C-KBD-1: $name changes the visible month and focuses $to', async ({ key, from, to }) => {
      const onValueChange = vi.fn()
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates
          rootProps={{ defaultVisibleMonth: from.slice(0, 7), onValueChange, onVisibleMonthChange }}
        />,
      )

      await focusCell(from)
      await user.keyboard(key)
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe(to.slice(0, 7))
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(cell(to)).toHaveFocus()
      expect(cell(to)).not.toHaveAttribute('data-outside-month')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves to the next month when ArrowRight leaves the last day, focusing the day in its own month', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onVisibleMonthChange }} />)
      // December 1 is shown as an outside day of November.
      expect(cell('2026-12-01')).toHaveAttribute('data-outside-month')

      await focusCell('2026-11-30')
      await user.keyboard('{ArrowRight}')
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(heading()).toBe('December 2026')
      expect(cell('2026-12-01')).toHaveFocus()
      expect(cell('2026-12-01')).not.toHaveAttribute('data-outside-month')
    })

    it('moves to the previous month when ArrowLeft leaves the first day', async () => {
      const { user } = await render(<Dates />)

      await focusCell('2026-11-01')
      await user.keyboard('{ArrowLeft}')
      expect(heading()).toBe('October 2026')
      expect(cell('2026-10-31')).toHaveFocus()
    })

    it('keeps the month and focus when onVisibleMonthChange cancels a keyboard move', async () => {
      const onVisibleMonthChange = vi.fn((_month: string, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Dates rootProps={{ onVisibleMonthChange }} />)

      await focusCell('2026-11-01')
      await user.keyboard('{ArrowLeft}')
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
      expect(heading()).toBe('November 2026')
      expect(cell('2026-11-01')).toHaveFocus()
    })

    it.each([
      { name: 'the locale he-IL', locale: 'he-IL', rtl: false },
      { name: 'a DirectionProvider', locale: 'en-US', rtl: true },
    ])(
      'C-KBD-2: swaps ArrowLeft and ArrowRight in right to left with $name',
      async ({ locale, rtl }) => {
        const calendar = <Dates rootProps={{ locale }} />
        const { user } = await render(
          rtl ? <DirectionProvider direction="rtl">{calendar}</DirectionProvider> : calendar,
        )

        await focusCell('2026-11-11')
        await user.keyboard('{ArrowLeft}')
        expect(cell('2026-11-12')).toHaveFocus()
        await user.keyboard('{ArrowRight}{ArrowRight}')
        expect(cell('2026-11-10')).toHaveFocus()
        await user.keyboard('{ArrowDown}')
        expect(cell('2026-11-17')).toHaveFocus()
      },
    )

    it.each([
      { name: 'he-IL (Sunday first)', locale: 'he-IL', home: '2026-11-08', end: '2026-11-14' },
      { name: 'ar-EG (Saturday first)', locale: 'ar-EG', home: '2026-11-07', end: '2026-11-13' },
    ])(
      'C-KBD-2: keeps Home and End on the locale week in right to left for $name',
      async ({ locale, home, end }) => {
        const { user } = await render(<Dates rootProps={{ locale }} />)

        await focusCell('2026-11-11')
        await user.keyboard('{Home}')
        expect(cell(home)).toHaveFocus()
        await user.keyboard('{End}')
        expect(cell(end)).toHaveFocus()
      },
    )

    it('does not handle arrow keys with Ctrl, Alt or Meta', async () => {
      const { user } = await render(<Dates />)

      await focusCell('2026-11-11')
      await user.keyboard('{Control>}{ArrowRight}{/Control}')
      await user.keyboard('{Alt>}{ArrowRight}{/Alt}')
      await user.keyboard('{Meta>}{ArrowRight}{/Meta}')
      expect(cell('2026-11-11')).toHaveFocus()
      // The same key without a modifier moves.
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-11-12')).toHaveFocus()
    })

    it('C-KBD-4: handles the keys only when a cell is the target', async () => {
      const onVisibleMonthChange = vi.fn()
      await render(<Dates rootProps={{ onVisibleMonthChange }} />)

      // On the Next button, inside the root: not handled, not prevented.
      await act(() => nextButton().focus())
      expect(await fireEvent.keyDown(nextButton(), { key: 'PageDown' })).toBe(true)
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      // On a cell: handled and prevented.
      await focusCell('2026-11-11')
      expect(await fireEvent.keyDown(cell('2026-11-11'), { key: 'PageDown' })).toBe(false)
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('tab stop', () => {
    it.each([
      { name: 'the selected day', props: { defaultValue: '2026-11-20' }, stop: '2026-11-20' },
      { name: 'today without a selection', props: {}, stop: '2026-11-07' },
      {
        name: 'the selected day over today',
        props: { defaultValue: '2026-11-03' },
        stop: '2026-11-03',
      },
      {
        name: 'the first enabled day when today is not shown',
        props: {
          defaultVisibleMonth: '2026-12',
          isDateDisabled: (date: string) => date === '2026-12-01',
        },
        stop: '2026-12-02',
      },
      {
        name: 'today when the selected day is disabled',
        props: {
          defaultValue: '2026-11-20',
          isDateDisabled: (date: string) => date === '2026-11-20',
        },
        stop: '2026-11-07',
      },
    ])(
      'C-ARIA-4: gives the only tab stop to $name and enters there with Tab',
      async ({ props, stop }) => {
        const { user } = await render(<Dates nav={false} rootProps={props} />)

        expect(tabStops()).toEqual([cell(stop)])
        expect(
          allCells()
            .filter((element) => element !== cell(stop))
            .every((element) => element.tabIndex === -1),
        ).toBe(true)
        await user.tab()
        expect(cell(stop)).toHaveFocus()
      },
    )

    it('does not move focus into the calendar on mount', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-20' }} />)
      expect(document.activeElement).toBe(document.body)
    })

    it('C-KBD-8: leaves the grid with Tab and comes back to the day that last had focus', async () => {
      const { user } = await render(
        <Dates nav={false} after rootProps={{ defaultValue: '2026-11-20' }} />,
      )

      await user.tab()
      expect(cell('2026-11-20')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-11-21')).toHaveFocus()
      expect(tabStops()).toEqual([cell('2026-11-21')])

      await user.tab()
      expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
      await user.tab({ shift: true })
      expect(cell('2026-11-21')).toHaveFocus()
    })

    it('C-KBD-8: falls back to the selected day when the last focused one is no longer visible', async () => {
      const { user } = await render(<Dates after rootProps={{ defaultValue: '2026-11-20' }} />)

      await focusCell('2026-11-20')
      await user.keyboard('{PageDown}')
      expect(cell('2026-12-20')).toHaveFocus()
      await user.click(prevButton())
      expect(heading()).toBe('November 2026')
      expect(tabStops()).toEqual([cell('2026-11-20')])
    })
  })

  describe('prop: min / max', () => {
    it('moves focus to the tab stop when a refreshed minimum excludes the active day', async () => {
      const { setProps } = await render(<Dates rootProps={{ min: '2026-11-01' }} />)
      await focusCell('2026-11-07')
      await setProps({ rootProps: { min: '2026-11-10' } })
      expect(cell('2026-11-07')).toHaveAttribute('aria-disabled', 'true')
      expect(tabStops()).toHaveLength(1)
      expect(tabStops()[0]).toHaveFocus()
    })

    it('C-KBD-3: keeps keyboard targets inside min and max', async () => {
      const { user } = await render(<Dates rootProps={{ min: '2026-11-05', max: '2026-11-25' }} />)

      await focusCell('2026-11-08')
      await user.keyboard('{ArrowUp}')
      expect(cell('2026-11-05')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(cell('2026-11-05')).toHaveFocus()

      await focusCell('2026-11-22')
      await user.keyboard('{ArrowDown}')
      expect(cell('2026-11-25')).toHaveFocus()
      await user.keyboard('{PageDown}')
      expect(cell('2026-11-25')).toHaveFocus()
      expect(heading()).toBe('November 2026')
    })

    it('C-ARIA-11: marks the days outside min and max aria-disabled and ignores their activation', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ min: '2026-11-05', onValueChange }} />)
      expect(cell('2026-11-04')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-04')).toHaveAttribute('data-disabled')
      expect(cell('2026-11-04')).not.toHaveAttribute('disabled')
      expect(cell('2026-11-05')).not.toHaveAttribute('aria-disabled')

      await user.click(cell('2026-11-04'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell('2026-11-04')).not.toHaveAttribute('data-selected')
    })

    it('C-ARIA-15: marks PrevButton aria-disabled (not disabled) at min, keeps it focusable and ignores clicks', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ min: '2026-11-03', onVisibleMonthChange }} />,
      )

      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')
      expect(prevButton()).toHaveAttribute('data-disabled')
      expect(prevButton()).not.toHaveAttribute('disabled')
      expect(nextButton()).not.toHaveAttribute('aria-disabled')

      await user.tab()
      expect(prevButton()).toHaveFocus()
      await user.click(prevButton())
      await user.keyboard('{Enter}')
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      expect(heading()).toBe('November 2026')
    })

    it('C-ARIA-15: marks NextButton aria-disabled at max and ignores clicks', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ max: '2026-11-30', onVisibleMonthChange }} />,
      )

      expect(nextButton()).toHaveAttribute('aria-disabled', 'true')
      expect(nextButton()).not.toHaveAttribute('disabled')
      expect(prevButton()).not.toHaveAttribute('aria-disabled')

      await user.click(nextButton())
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      expect(heading()).toBe('November 2026')

      // Previous still works, and Next then works again.
      await user.click(prevButton())
      expect(heading()).toBe('October 2026')
      expect(nextButton()).not.toHaveAttribute('aria-disabled')
    })

    it.each([
      {
        name: 'after today to the month of min',
        props: { min: '2027-01-10' },
        month: 'January 2027',
      },
      {
        name: 'before today to the month of max',
        props: { max: '2026-09-15' },
        month: 'September 2026',
      },
    ])('moves the visible month $name', async ({ props, month }) => {
      await render(<Dates rootProps={props} />)
      expect(heading()).toBe(month)
    })

    it('C-VAL-2: warns in development when min is after max', async () => {
      await expect(async () => {
        await render(<Dates rootProps={{ min: '2026-11-20', max: '2026-11-10' }} />)
      }).toWarnDev('Calendar: `min` (2026-11-20) is after `max` (2026-11-10)')
    })
  })

  describe('unavailable and disabled days', () => {
    it('C-KBD-3: lets an unavailable day hold focus but not be chosen', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates
          rootProps={{ onValueChange, isDateUnavailable: (date: string) => date === '2026-11-12' }}
        />,
      )
      expect(cell('2026-11-12')).toHaveAttribute('data-unavailable')
      expect(cell('2026-11-12')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-13')).not.toHaveAttribute('data-unavailable')

      await focusCell('2026-11-11')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-11-12')).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.click(cell('2026-11-12'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell('2026-11-12')).not.toHaveAttribute('data-selected')
    })

    it('C-KBD-3: skips an isDateDisabled day with the arrows and does not let it be chosen', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates
          rootProps={{ onValueChange, isDateDisabled: (date: string) => date === '2026-11-12' }}
        />,
      )
      expect(cell('2026-11-12')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-12')).toHaveAttribute('data-disabled')

      await focusCell('2026-11-11')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-11-13')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(cell('2026-11-11')).toHaveFocus()

      await user.click(cell('2026-11-12'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('C-ARIA-12: marks the grid and every cell aria-disabled and removes the tab stop when disabled', async () => {
      const onValueChange = vi.fn()
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ disabled: true, onValueChange, onVisibleMonthChange }} />,
      )

      expect(allCells().length).toBeGreaterThan(0)
      expect(allCells().every((element) => element.getAttribute('aria-disabled') === 'true')).toBe(
        true,
      )
      expect(tabStops()).toEqual([])
      expect(screen.getByRole('group')).toHaveAttribute('data-disabled')
      expect(screen.getByRole('grid')).toHaveAttribute('aria-disabled', 'true')
      expect(prevButton()).toHaveAttribute('aria-disabled', 'true')
      expect(nextButton()).toHaveAttribute('aria-disabled', 'true')
      expect(document.querySelectorAll('[disabled]:not(input)')).toHaveLength(0)

      await user.click(cell('2026-11-09'))
      await user.click(nextButton())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
    })

    it('C-ARIA-12: does not change the value when readOnly but still moves focus and the month', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ readOnly: true, defaultValue: '2026-11-03', onValueChange }} />,
      )
      expect(screen.getByRole('group')).toHaveAttribute('data-readonly')
      expect(screen.getByRole('grid')).toHaveAttribute('aria-readonly', 'true')

      await user.click(cell('2026-11-09'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(cell('2026-11-03')).toHaveAttribute('data-selected')

      await focusCell('2026-11-09')
      await user.keyboard('{ArrowRight}')
      expect(cell('2026-11-10')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{PageDown}')
      expect(cell('2026-12-10')).toHaveFocus()
    })
  })

  describe('prop: firstDayOfWeek and locale', () => {
    it.each([
      { name: 'en-US starts on Sunday', locale: 'en-US', fdw: undefined, first: 'Sunday' },
      { name: 'de-DE starts on Monday', locale: 'de-DE', fdw: undefined, first: 'Montag' },
      { name: 'ar-EG starts on Saturday', locale: 'ar-EG', fdw: undefined, first: 'السبت' },
      {
        name: 'firstDayOfWeek 3 overrides en-US',
        locale: 'en-US',
        fdw: 3,
        first: 'Wednesday',
      },
      { name: 'firstDayOfWeek 0 overrides de-DE', locale: 'de-DE', fdw: 0, first: 'Sonntag' },
    ])('orders the header cells: $name', async ({ locale, fdw, first }) => {
      await render(<Dates rootProps={{ locale, firstDayOfWeek: fdw }} />)
      const headers = screen.getAllByRole('columnheader')
      expect(headers).toHaveLength(7)
      expect(headers[0]).toHaveAccessibleName(first)
    })

    it('lays out the rows from the first day of the week', async () => {
      await render(<Dates rootProps={{ locale: 'de-DE' }} />)
      // November 2026 starts on a Sunday, so a Monday-first week begins on October 26.
      const firstRow = screen.getByRole('grid').querySelector('tbody tr') as HTMLElement
      const dates = Array.from(firstRow.querySelectorAll('[role="gridcell"]')).map((element) =>
        element.getAttribute('data-value'),
      )
      expect(dates).toEqual([
        '2026-10-26',
        '2026-10-27',
        '2026-10-28',
        '2026-10-29',
        '2026-10-30',
        '2026-10-31',
        '2026-11-01',
      ])
    })

    it('renders the digits and month names of ar-EG', async () => {
      await render(<Dates rootProps={{ locale: 'ar-EG' }} />)
      expect(cell('2026-11-07').textContent).toBe('٧')
      expect(heading()).toBe('نوفمبر ٢٠٢٦')
      expect(cell('2026-11-07')).toHaveAccessibleName('السبت، ٧ نوفمبر ٢٠٢٦, today')
    })

    it('renders the month name of ja-JP', async () => {
      await render(<Dates rootProps={{ locale: 'ja-JP' }} />)
      expect(heading()).toBe('2026年11月')
      expect(cell('2026-11-07').textContent).toBe('7')
      expect(screen.getAllByRole('columnheader')[0].textContent).toBe('日')
    })

    it('marks the locale’s weekend: Friday and Saturday in ar-EG', async () => {
      await render(<Dates rootProps={{ locale: 'ar-EG' }} />)
      expect(cell('2026-11-06')).toHaveAttribute('data-weekend')
      expect(cell('2026-11-07')).toHaveAttribute('data-weekend')
      expect(cell('2026-11-08')).not.toHaveAttribute('data-weekend')
    })
  })

  describe('prop: fixedWeeks', () => {
    it.each([
      { name: 'November 2026', month: '2026-11', rows: 5 },
      {
        name: 'February 2026, which starts on the first day of the week',
        month: '2026-02',
        rows: 4,
      },
    ])('renders the weeks of $name, and six with fixedWeeks', async ({ month, rows }) => {
      const { setProps } = await render(<Dates rootProps={{ defaultVisibleMonth: month }} />)
      expect(bodyRows(screen.getByRole('grid'))).toBe(rows)

      await setProps({ rootProps: { defaultVisibleMonth: month, fixedWeeks: true } })
      expect(bodyRows(screen.getByRole('grid'))).toBe(6)
    })
  })

  describe('prop: visibleMonths', () => {
    it('C-ARIA-2: renders a grid per offset, each named by the Heading of its month', async () => {
      await render(<Dates months={2} rootProps={{ visibleMonths: 2 }} />)
      expect(grids()).toHaveLength(2)
      expect(heading(0)).toBe('November 2026')
      expect(heading(1)).toBe('December 2026')
      expect(grids()[0]).toHaveAttribute('aria-labelledby', screen.getByTestId('heading-0').id)
      expect(grids()[1]).toHaveAttribute('aria-labelledby', screen.getByTestId('heading-1').id)
      expect(screen.getByTestId('heading-0').id).not.toBe(screen.getByTestId('heading-1').id)
      expect(grids()[0]).toHaveAccessibleName('November 2026')
      expect(grids()[1]).toHaveAccessibleName('December 2026')
      expect(grids()[0].contains(cell('2026-11-15'))).toBe(true)
      expect(grids()[1].contains(cell('2026-12-15'))).toBe(true)
    })

    it('C-STAT-1: makes only the first Heading a live region', async () => {
      await render(<Dates months={2} rootProps={{ visibleMonths: 2 }} />)
      expect(screen.getByTestId('heading-0')).toHaveAttribute('aria-live', 'polite')
      expect(screen.getByTestId('heading-1')).not.toHaveAttribute('aria-live')
      expect(document.querySelectorAll('[aria-live="assertive"]')).toHaveLength(0)
    })

    it('C-ARIA-9: shows each date once: an outside day another visible month shows is a hidden, empty cell', async () => {
      await render(
        <Dates
          months={2}
          rootProps={{
            visibleMonths: 2,
            defaultVisibleMonth: '2026-11',
            defaultValue: '2026-12-01',
          }}
        />,
      )
      const decemberFirst = document.querySelectorAll<HTMLElement>(
        '[role="gridcell"][data-value="2026-12-01"]',
      )
      expect(decemberFirst).toHaveLength(2)
      const [duplicate, own] = Array.from(decemberFirst)
      expect(grids()[0].contains(duplicate)).toBe(true)
      expect(duplicate).toHaveAttribute('aria-hidden', 'true')
      expect(duplicate).not.toHaveAttribute('aria-label')
      expect(duplicate).not.toHaveAttribute('aria-selected')
      expect(duplicate.textContent).toBe('')
      expect(own).toHaveAttribute('aria-selected', 'true')
      expect(screen.getAllByRole('gridcell', { name: /December 1, 2026/ })).toEqual([own])
      // An outside day no visible month shows stays.
      expect(cell('2027-01-02')).toHaveAttribute('data-outside-month')
    })

    it('C-ARIA-10: marks today once across the visible months', async () => {
      await render(
        <Dates
          months={2}
          rootProps={{ visibleMonths: 2, defaultVisibleMonth: '2026-11', today: '2026-12-02' }}
        />,
      )
      expect(document.querySelectorAll('[aria-current="date"]')).toEqual(
        expect.objectContaining({ length: 1 }),
      )
      expect(cell('2026-12-02')).toHaveAttribute('aria-current', 'date')
      expect(grids()[1].contains(cell('2026-12-02'))).toBe(true)
    })

    it('moves focus into the second grid with PageDown without moving the months', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates months={2} rootProps={{ visibleMonths: 2, onVisibleMonthChange }} />,
      )

      await focusCell('2026-11-30')
      expect(grids()[0].contains(document.activeElement)).toBe(true)
      await user.keyboard('{PageDown}')
      expect(cell('2026-12-30')).toHaveFocus()
      expect(grids()[1].contains(document.activeElement)).toBe(true)
      expect(onVisibleMonthChange).not.toHaveBeenCalled()
      expect(heading(0)).toBe('November 2026')
    })

    it('moves the window by one month when a key leaves the last visible month', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates months={2} rootProps={{ visibleMonths: 2, onVisibleMonthChange }} />,
      )

      await focusCell('2026-12-31')
      await user.keyboard('{ArrowRight}')
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(heading(0)).toBe('December 2026')
      expect(heading(1)).toBe('January 2027')
      expect(cell('2027-01-01')).toHaveFocus()
      expect(grids()[1].contains(document.activeElement)).toBe(true)
    })

    it.each([
      { pageBehavior: 'visible', next: '2027-01', first: 'January 2027' },
      { pageBehavior: 'single', next: '2026-12', first: 'December 2026' },
    ])(
      'moves to $next with NextButton and pageBehavior $pageBehavior',
      async ({ pageBehavior, next, first }) => {
        const onVisibleMonthChange = vi.fn()
        const { user } = await render(
          <Dates months={2} rootProps={{ visibleMonths: 2, pageBehavior, onVisibleMonthChange }} />,
        )

        await user.click(nextButton())
        expect(onVisibleMonthChange.mock.calls[0][0]).toBe(next)
        expect(heading(0)).toBe(first)
      },
    )
  })

  describe('prop: visibleMonth / defaultVisibleMonth / onVisibleMonthChange', () => {
    it('starts on defaultVisibleMonth and pages with PrevButton and NextButton', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultVisibleMonth: '2027-03', onVisibleMonthChange }} />,
      )
      expect(heading()).toBe('March 2027')

      await user.click(nextButton())
      expect(heading()).toBe('April 2027')
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2027-04')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('pointer')

      await user.click(prevButton())
      await user.click(prevButton())
      expect(heading()).toBe('February 2027')
      expect(onVisibleMonthChange.mock.calls[2][0]).toBe('2027-02')
    })

    it('accepts a full date as the visible month', async () => {
      await render(<Dates rootProps={{ defaultVisibleMonth: '2027-03-15' }} />)
      expect(heading()).toBe('March 2027')
    })

    it('keeps a controlled visibleMonth until the prop changes', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user, setProps } = await render(
        <Dates rootProps={{ visibleMonth: '2026-11', onVisibleMonthChange }} />,
      )

      await user.click(nextButton())
      expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
      expect(heading()).toBe('November 2026')

      await setProps({ rootProps: { visibleMonth: '2026-12', onVisibleMonthChange } })
      expect(heading()).toBe('December 2026')
    })

    it('keeps the month when onVisibleMonthChange cancels a button press', async () => {
      const onVisibleMonthChange = vi.fn((_month: string, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(<Dates rootProps={{ onVisibleMonthChange }} />)

      await user.click(nextButton())
      expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
      expect(heading()).toBe('November 2026')
    })

    it('reports a keyboard reason when NextButton is pressed with Enter', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onVisibleMonthChange }} />)

      await user.tab()
      await user.tab()
      expect(nextButton()).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(heading()).toBe('December 2026')
    })
  })

  describe('prop: highlightedDate / onHighlightChange', () => {
    it('reports the focused day and null when focus leaves', async () => {
      const onHighlightChange = vi.fn()
      const { user } = await render(<Dates nav={false} after rootProps={{ onHighlightChange }} />)

      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith('2026-11-07')
      await user.keyboard('{ArrowRight}')
      expect(onHighlightChange).toHaveBeenLastCalledWith('2026-11-08')
      await user.tab()
      expect(onHighlightChange).toHaveBeenLastCalledWith(null)
    })

    it('moves focus to highlightedDate only while focus is inside the calendar', async () => {
      const { user, setProps } = await render(
        <Dates nav={false} rootProps={{ highlightedDate: '2026-11-07' }} />,
      )

      await setProps({ rootProps: { highlightedDate: '2026-11-10' } })
      expect(document.activeElement).toBe(document.body)

      await user.tab()
      expect(cell('2026-11-10')).toHaveFocus()
      await setProps({ rootProps: { highlightedDate: '2026-11-20' } })
      expect(cell('2026-11-20')).toHaveFocus()
      expect(cell('2026-11-20')).toHaveAttribute('data-highlighted')
    })

    it('shows the month of a highlightedDate in another month', async () => {
      const onVisibleMonthChange = vi.fn()
      const { user, setProps } = await render(
        <Dates nav={false} rootProps={{ highlightedDate: '2026-11-07', onVisibleMonthChange }} />,
      )

      await user.tab()
      expect(cell('2026-11-07')).toHaveFocus()
      await setProps({ rootProps: { highlightedDate: '2027-02-14', onVisibleMonthChange } })
      expect(heading()).toBe('February 2027')
      expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('none')
      expect(cell('2027-02-14')).toHaveFocus()
    })
  })

  describe('today', () => {
    it('fills the grid after mount without today or a month source', async () => {
      await render(<Dates rootProps={{ today: undefined }} />)
      expect(bodyRows(screen.getByRole('grid'))).toBeGreaterThan(3)
      expect(heading()).not.toBe('')
    })

    it('marks exactly the today prop with data-today', async () => {
      await render(<Dates rootProps={{ today: '2026-11-19' }} />)
      expect(document.querySelectorAll('[role="gridcell"][data-today]')).toHaveLength(1)
      expect(cell('2026-11-19')).toHaveAttribute('data-today')
      expect(cell('2026-11-19')).toHaveAttribute('aria-current', 'date')
    })
  })

  describe('forms', () => {
    it('C-VAL-3: submits the date under the name from a visually hidden date input', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'day', defaultValue: '2026-11-03' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      const input = form.querySelector('input[name="day"]') as HTMLInputElement
      expect(input.type).toBe('date')
      expect(submitted(form)).toEqual([['day', '2026-11-03']])

      await user.click(cell('2026-11-09'))
      expect(submitted(form)).toEqual([['day', '2026-11-09']])
    })

    it('C-VAL-3: submits an empty string without a date', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'day' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['day', '']])
    })

    it('submits one entry per date when multiple', async () => {
      await render(
        <form data-testid="form">
          <Dates
            rootProps={{ name: 'days', multiple: true, defaultValue: ['2026-11-20', '2026-11-03'] }}
          />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['days', '2026-11-03'],
        ['days', '2026-11-20'],
      ])
    })

    it('submits nothing without a name', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ defaultValue: '2026-11-03' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('does not submit when disabled', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'day', defaultValue: '2026-11-03', disabled: true }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it.each([
      { name: 'single', props: { name: 'day' } },
      { name: 'multiple', props: { name: 'days', multiple: true } },
    ])('blocks submission with required until a date is chosen ($name)', async ({ props }) => {
      const { user } = await render(
        <form data-testid="form">
          <Dates rootProps={{ ...props, required: true }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(screen.getByRole('group')).toHaveAttribute('data-required')
      expect(form.checkValidity()).toBe(false)

      await user.click(cell('2026-11-09'))
      expect(form.checkValidity()).toBe(true)
    })
  })

  describe('Field integration', () => {
    it('is named by Field.Label and takes the Field name', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="arrival">
            <Field.Label data-testid="label">Arrival</Field.Label>
            <Dates rootProps={{ defaultValue: '2026-11-03', 'aria-label': undefined }} />
          </Field.Root>
        </form>,
      )

      expect(screen.getByRole('group', { name: 'Arrival' })).toHaveAttribute(
        'aria-labelledby',
        screen.getByTestId('label').id,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['arrival', '2026-11-03'],
      ])
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Dates />
        </Field.Root>,
      )
      expect(screen.getByRole('group')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-09')).toHaveAttribute('aria-disabled', 'true')
    })

    it('shows the Field state as data attributes: touched and dirty after use, filled with a value', async () => {
      const { user } = await render(
        <Field.Root name="arrival" data-testid="field">
          <Dates nav={false} after />
        </Field.Root>,
      )

      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-filled')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-touched')

      await user.click(cell('2026-11-09'))
      expect(field).toHaveAttribute('data-filled')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-focused')

      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('reports a required Field without a date as invalid on submit and clears it once chosen', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="arrival" data-testid="field">
            <Dates rootProps={{ required: true }} />
            <Field.Error match="valueMissing" data-testid="error">
              Choose a date
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )

      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
      expect(onFormSubmit).not.toHaveBeenCalled()

      await user.click(cell('2026-11-09'))
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      expect(screen.queryByTestId('error')).toBe(null)
      expect(onFormSubmit).toHaveBeenCalledTimes(1)
    })

    it('shows a Form error given for the name', async () => {
      await render(
        <Form errors={{ arrival: 'Fully booked' }}>
          <Field.Root name="arrival" data-testid="field">
            <Dates />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>,
      )

      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Fully booked')
    })

    it('C-ARIA-13: does not put aria-invalid on the group when the Field is invalid', async () => {
      await render(
        <Form errors={{ arrival: 'Fully booked' }}>
          <Field.Root name="arrival" data-testid="field">
            <Dates />
          </Field.Root>
        </Form>,
      )

      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByRole('group')).not.toHaveAttribute('aria-invalid')
    })
  })

  describe('accessible name', () => {
    it('warns in development when the calendar has no accessible name', async () => {
      await expect(async () => {
        await render(
          <Calendar.Root locale="en-US" today={TODAY}>
            <Calendar.Heading />
          </Calendar.Root>,
        )
        await new Promise((resolve) => {
          setTimeout(resolve, 20)
        })
      }).toWarnDev('Base UI: A Calendar has no accessible name.')
    })
  })
})
