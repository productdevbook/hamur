import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { RangeCalendar } from '@base-ui/react/range-calendar'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of RangeCalendar. Upstream has no RangeCalendar, so this file is the spec
 * (`docs/design/log/calendar.md`, and the checklist of `calendar-w3c.md` section 7, whose ids
 * the titles name). The parts it shares with Calendar are tested in `calendar/Calendar.test.tsx`;
 * this file tests what a range adds. Every test pins `locale` and `today`.
 */

const TODAY = '2026-11-07'

function Stay(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  return (
    <RangeCalendar.Root aria-label="Stay" locale="en-US" today={TODAY} {...rootProps}>
      <RangeCalendar.PrevButton />
      <RangeCalendar.Heading data-testid="heading" />
      <RangeCalendar.NextButton />
      <RangeCalendar.Grid>
        {(grid: any) => (
          <>
            <RangeCalendar.GridHeader>
              <RangeCalendar.GridRow>
                {grid.weekdays.map((weekday: any) => (
                  <RangeCalendar.HeaderCell key={weekday.index} weekday={weekday.index} />
                ))}
              </RangeCalendar.GridRow>
            </RangeCalendar.GridHeader>
            <RangeCalendar.GridBody>
              {grid.weeks.map((week: any, index: number) => (
                <RangeCalendar.GridRow key={index}>
                  {week.map((entry: any) => (
                    <RangeCalendar.Cell key={entry.date} date={entry.date}>
                      <RangeCalendar.Day />
                    </RangeCalendar.Cell>
                  ))}
                </RangeCalendar.GridRow>
              ))}
            </RangeCalendar.GridBody>
          </>
        )}
      </RangeCalendar.Grid>
    </RangeCalendar.Root>
  )
}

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
const withAttribute = (name: string) =>
  allCells()
    .filter((element) => element.hasAttribute(name))
    .map((element) => element.getAttribute('data-value'))
const status = () => screen.getByRole('status').textContent
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())

async function focusCell(date: string) {
  await act(() => cell(date).focus())
  expect(cell(date)).toHaveFocus()
}

describe('<RangeCalendar />', () => {
  const { render } = createRenderer()

  describe('structure', () => {
    it('C-ARIA-7: marks the root as a range and the grid multiselectable', async () => {
      await render(<Stay />)
      expect(screen.getByRole('group', { name: 'Stay' })).toHaveAttribute('data-range')
      expect(screen.getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')
      expect(screen.getByRole('grid')).toHaveAccessibleName('November 2026')
    })

    it('C-ARIA-7: marks every committed cell from start to end with aria-selected and the range data attributes', async () => {
      await render(
        <Stay rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-06' } }} />,
      )

      expect(withAttribute('data-selected')).toEqual([
        '2026-11-03',
        '2026-11-04',
        '2026-11-05',
        '2026-11-06',
      ])
      expect(withAttribute('data-range-start')).toEqual(['2026-11-03'])
      expect(withAttribute('data-range-end')).toEqual(['2026-11-06'])
      expect(withAttribute('data-in-range')).toEqual(['2026-11-04', '2026-11-05'])
      expect(cell('2026-11-03')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-11-06')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2026-11-07')).toHaveAttribute('aria-selected', 'false')
      expect(cell('2026-11-02')).toHaveAttribute('aria-selected', 'false')
      expect(cell('2026-11-04')).toHaveAccessibleName('Wednesday, November 4, 2026, selected')
    })

    it('orders a range given backwards', async () => {
      await render(
        <Stay rootProps={{ defaultValue: { start: '2026-11-06', end: '2026-11-03' } }} />,
      )
      expect(withAttribute('data-range-start')).toEqual(['2026-11-03'])
      expect(withAttribute('data-range-end')).toEqual(['2026-11-06'])
    })

    it('marks a one-day range as both start and end', async () => {
      await render(
        <Stay rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-03' } }} />,
      )
      expect(cell('2026-11-03')).toHaveAttribute('data-range-start')
      expect(cell('2026-11-03')).toHaveAttribute('data-range-end')
      expect(withAttribute('data-in-range')).toEqual([])
    })

    it('mirrors the range attributes on the Day', async () => {
      await render(
        <Stay rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-06' } }} />,
      )
      const dayPart = cell('2026-11-04').firstElementChild as HTMLElement
      expect(dayPart).toHaveAttribute('data-in-range')
      expect(cell('2026-11-03').firstElementChild).toHaveAttribute('data-range-start')
    })
  })

  describe('selecting a range', () => {
    it('C-KBD-6: sets the anchor on the first press without reporting a value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ onValueChange }} />)
      expect(withAttribute('data-preview')).toEqual([])

      await user.click(cell('2026-11-10'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(withAttribute('data-preview')).toEqual(['2026-11-10'])
      expect(cell('2026-11-10')).toHaveAttribute('data-preview-start')
      expect(cell('2026-11-10')).toHaveAttribute('data-preview-end')
      // The pending range is not selection.
      expect(cell('2026-11-10')).toHaveAttribute('aria-selected', 'false')
    })

    it('C-KBD-6: commits the range on the second click', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-12'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-12' })
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(withAttribute('data-preview')).toEqual([])
      expect(withAttribute('data-selected')).toEqual(['2026-11-10', '2026-11-11', '2026-11-12'])
      expect(screen.getByRole('group')).not.toHaveAttribute('data-empty')
    })

    it('orders the committed range when the second date is earlier', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-05'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-05', end: '2026-11-10' })
      expect(withAttribute('data-range-start')).toEqual(['2026-11-05'])
      expect(withAttribute('data-range-end')).toEqual(['2026-11-10'])
    })

    it('C-KBD-5: previews with the arrow keys and commits with Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ onValueChange }} />)

      await focusCell('2026-11-10')
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(cell('2026-11-12')).toHaveFocus()
      expect(withAttribute('data-preview')).toEqual(['2026-11-10', '2026-11-11', '2026-11-12'])
      expect(withAttribute('data-preview-start')).toEqual(['2026-11-10'])
      expect(withAttribute('data-preview-end')).toEqual(['2026-11-12'])

      await user.keyboard(' ')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-12' })
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('previews backwards from the anchor with the arrow keys', async () => {
      const { user } = await render(<Stay />)

      await focusCell('2026-11-10')
      await user.keyboard('{Enter}{ArrowUp}')
      expect(cell('2026-11-03')).toHaveFocus()
      expect(withAttribute('data-preview-start')).toEqual(['2026-11-03'])
      expect(withAttribute('data-preview-end')).toEqual(['2026-11-10'])
    })

    it('previews to the day under the pointer', async () => {
      const { user } = await render(<Stay />)

      await user.click(cell('2026-11-10'))
      await user.hover(cell('2026-11-14'))
      expect(withAttribute('data-preview')).toEqual([
        '2026-11-10',
        '2026-11-11',
        '2026-11-12',
        '2026-11-13',
        '2026-11-14',
      ])
      expect(cell('2026-11-14')).toHaveAttribute('data-preview-end')

      await user.hover(cell('2026-11-08'))
      expect(withAttribute('data-preview-start')).toEqual(['2026-11-08'])
      expect(withAttribute('data-preview-end')).toEqual(['2026-11-10'])
    })

    it('does not preview on hover without an anchor', async () => {
      const { user } = await render(<Stay />)

      await user.hover(cell('2026-11-14'))
      expect(withAttribute('data-preview')).toEqual([])
    })

    it('keeps a controlled value until the prop changes', async () => {
      const onValueChange = vi.fn()
      const value = { start: '2026-11-03', end: '2026-11-04' }
      const { user, setProps } = await render(<Stay rootProps={{ value, onValueChange }} />)

      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-12'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-12' })
      expect(withAttribute('data-selected')).toEqual(['2026-11-03', '2026-11-04'])

      await setProps({
        rootProps: { value: { start: '2026-11-10', end: '2026-11-12' }, onValueChange },
      })
      expect(withAttribute('data-selected')).toEqual(['2026-11-10', '2026-11-11', '2026-11-12'])
    })

    it('keeps the uncontrolled value when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Stay
          rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-04' }, onValueChange }}
        />,
      )

      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-12'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(withAttribute('data-selected')).toEqual(['2026-11-03', '2026-11-04'])
    })

    it('does not start a range when readOnly', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ readOnly: true, onValueChange }} />)

      await user.click(cell('2026-11-10'))
      expect(withAttribute('data-preview')).toEqual([])
      await user.click(cell('2026-11-12'))
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('Escape', () => {
    it('C-KBD-5: cancels the pending range', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Stay rootProps={{ onValueChange }} />)

      await user.click(cell('2026-11-10'))
      expect(withAttribute('data-preview')).toEqual(['2026-11-10'])
      expect(await fireEvent.keyDown(cell('2026-11-10'), { key: 'Escape' })).toBe(false)
      expect(withAttribute('data-preview')).toEqual([])

      // The next press starts a new range instead of committing one.
      await user.click(cell('2026-11-12'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(withAttribute('data-preview')).toEqual(['2026-11-12'])
    })

    it('is not consumed when no range is pending', async () => {
      await render(<Stay />)

      await focusCell('2026-11-10')
      expect(await fireEvent.keyDown(cell('2026-11-10'), { key: 'Escape' })).toBe(true)
    })
  })

  describe('prop: isDateUnavailable', () => {
    it('receives the anchor and does nothing when the end is unavailable', async () => {
      const onValueChange = vi.fn()
      const isDateUnavailable = vi.fn(
        (date: string, anchor: string | null) => anchor != null && date > '2026-11-13',
      )
      const { user } = await render(<Stay rootProps={{ onValueChange, isDateUnavailable }} />)
      expect(cell('2026-11-15')).not.toHaveAttribute('data-unavailable')
      expect(isDateUnavailable).toHaveBeenCalledWith('2026-11-15', null)

      await user.click(cell('2026-11-10'))
      expect(isDateUnavailable).toHaveBeenCalledWith('2026-11-15', '2026-11-10')
      expect(cell('2026-11-15')).toHaveAttribute('data-unavailable')
      expect(cell('2026-11-15')).toHaveAttribute('aria-disabled', 'true')

      await user.click(cell('2026-11-15'))
      expect(onValueChange).not.toHaveBeenCalled()
      // The anchor stays, so a valid end still commits.
      expect(cell('2026-11-10')).toHaveAttribute('data-preview-start')
      await user.click(cell('2026-11-12'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-12' })
    })
  })

  describe('status region', () => {
    it('C-STAT-3: announces the start, the commit and the cancel, not every arrow key', async () => {
      const { user } = await render(<Stay />)
      expect(status()).toBe('')

      await focusCell('2026-11-10')
      await user.keyboard('{Enter}')
      expect(status()).toBe('From Tuesday, November 10, 2026, choose the end date')
      await user.keyboard('{ArrowRight}')
      expect(status()).toBe('From Tuesday, November 10, 2026, choose the end date')

      await user.keyboard('{ArrowRight}{Enter}')
      expect(status()).toBe('Tuesday, November 10, 2026 to Thursday, November 12, 2026 selected')

      await user.keyboard('{Enter}{Escape}')
      expect(status()).toBe('Range selection canceled')
    })

    it('takes the status texts from labels', async () => {
      const { user } = await render(
        <Stay
          rootProps={{
            labels: { rangeStart: 'Ab {date}', rangeSelected: '{start} bis {end}' },
          }}
        />,
      )

      await user.click(cell('2026-11-10'))
      expect(status()).toBe('Ab Tuesday, November 10, 2026')
      await user.click(cell('2026-11-11'))
      expect(status()).toBe('Tuesday, November 10, 2026 bis Wednesday, November 11, 2026')
    })
  })

  describe('forms', () => {
    it('C-VAL-3: submits name-start and name-end from two date inputs', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Stay
            rootProps={{ name: 'stay', defaultValue: { start: '2026-11-03', end: '2026-11-06' } }}
          />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect((form.querySelector('input[name="stay-start"]') as HTMLInputElement).type).toBe('date')
      expect((form.querySelector('input[name="stay-end"]') as HTMLInputElement).type).toBe('date')
      expect(submitted(form)).toEqual([
        ['stay-start', '2026-11-03'],
        ['stay-end', '2026-11-06'],
      ])

      await user.click(cell('2026-11-12'))
      await user.click(cell('2026-11-10'))
      expect(submitted(form)).toEqual([
        ['stay-start', '2026-11-10'],
        ['stay-end', '2026-11-12'],
      ])
    })

    it('C-VAL-3: submits empty ends without a range', async () => {
      await render(
        <form data-testid="form">
          <Stay rootProps={{ name: 'stay' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['stay-start', ''],
        ['stay-end', ''],
      ])
    })

    it('blocks submission with required until a range is committed', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Stay rootProps={{ name: 'stay', required: true }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)

      await user.click(cell('2026-11-10'))
      expect(form.checkValidity()).toBe(false)
      await user.click(cell('2026-11-12'))
      expect(form.checkValidity()).toBe(true)
    })

    it('takes the Field name and is filled once a range is committed', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Field.Root name="trip" data-testid="field">
            <Field.Label>Trip</Field.Label>
            <Stay rootProps={{ 'aria-label': undefined }} />
          </Field.Root>
        </form>,
      )
      expect(screen.getByRole('group', { name: 'Trip' })).not.toBe(null)
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')

      await user.click(cell('2026-11-10'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
      await user.click(cell('2026-11-12'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-filled')
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['trip-start', '2026-11-10'],
        ['trip-end', '2026-11-12'],
      ])
    })
  })
})
