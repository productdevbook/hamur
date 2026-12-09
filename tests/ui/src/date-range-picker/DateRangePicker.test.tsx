import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DateRangePicker } from '@base-ui/react/date-range-picker'
import { Calendar } from '@base-ui/react/calendar'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor, within } from '@mui/internal-test-utils'

/**
 * The behavior tests of DateRangePicker. Upstream has no DateRangePicker, so this file is the spec
 * (`docs/design/log/date-picker-research.md` sections 6 and 10). What it shares with DatePicker
 * (the popup, focus, dismissal, Field plumbing) is tested in `date-picker/DatePicker.test.tsx`;
 * this file tests what a range adds: two inputs, the pending start, and the order of the ends.
 * Every test pins `locale` and `today`.
 */

const TODAY = '2026-11-07'

function Days() {
  return (
    <Calendar.Grid>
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
  )
}

function Range(props: { rootProps?: Record<string, any>; presets?: boolean; field?: boolean }) {
  const { rootProps = {}, presets, field } = props
  const months = rootProps.visibleMonths ?? 1
  const picker = (
    <DateRangePicker.Root locale="en-US" today={TODAY} {...rootProps}>
      <DateRangePicker.Control data-testid="control" {...(field ? {} : { 'aria-label': 'Stay' })}>
        <DateRangePicker.Input type="start" data-testid="start" />
        <DateRangePicker.Separator data-testid="separator">–</DateRangePicker.Separator>
        <DateRangePicker.Input type="end" data-testid="end" />
        <DateRangePicker.Clear data-testid="clear" />
        <DateRangePicker.Trigger data-testid="trigger">Open</DateRangePicker.Trigger>
      </DateRangePicker.Control>
      <DateRangePicker.Portal>
        <DateRangePicker.Positioner>
          <DateRangePicker.Popup data-testid="popup">
            {presets ? (
              <div>
                <DateRangePicker.Preset
                  data-testid="week"
                  value={(today: string) => {
                    const end = new Date(`${today}T00:00:00Z`)
                    end.setUTCDate(end.getUTCDate() + 6)
                    return { start: today, end: end.toISOString().slice(0, 10) } as any
                  }}
                >
                  Next 7 days
                </DateRangePicker.Preset>
                <DateRangePicker.Preset
                  data-testid="fixed"
                  value={{ start: '2026-12-24', end: '2026-12-26' } as any}
                >
                  Christmas
                </DateRangePicker.Preset>
              </div>
            ) : null}
            <DateRangePicker.Calendar>
              <Calendar.PrevButton />
              <Calendar.Heading data-testid="heading" />
              {months > 1 ? <Calendar.Heading data-testid="heading-2" offset={1} /> : null}
              <Calendar.NextButton />
              <Days />
            </DateRangePicker.Calendar>
            <DateRangePicker.Close>Close</DateRangePicker.Close>
          </DateRangePicker.Popup>
        </DateRangePicker.Positioner>
      </DateRangePicker.Portal>
    </DateRangePicker.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root name="stay" data-testid="field">
          <Field.Label>Stay</Field.Label>
          {picker}
          <Field.Error data-testid="error" />
        </Field.Root>
      ) : (
        picker
      )}
      <button type="button" data-testid="outside">
        outside
      </button>
      <div data-testid="blank">blank</div>
    </div>
  )
}

function seg(which: 'start' | 'end', type: string): HTMLInputElement {
  const found = document
    .querySelector(`[data-testid="${which}"]`)!
    .querySelector<HTMLInputElement>(`input[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No ${which} segment of type ${type}`)
  }
  return found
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

const trigger = () => screen.getByTestId('trigger')
const dialog = () => screen.queryByRole('dialog')
const heading = () => screen.getByTestId('heading').textContent
const status = () => screen.getByRole('status').textContent
const texts = (which: 'start' | 'end') =>
  Array.from(
    document
      .querySelector(`[data-testid="${which}"]`)!
      .querySelectorAll<HTMLInputElement>('input[data-type]'),
  ).map((element) => element.value)
const hiddenInputs = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden="true"][name]'))

async function focus(which: 'start' | 'end', type: string) {
  await act(() => seg(which, type).focus())
  expect(seg(which, type)).toHaveFocus()
}

function beforeInput(target: HTMLElement, data: string) {
  return fireEvent(
    target,
    new InputEvent('beforeinput', {
      inputType: 'insertText',
      data,
      bubbles: true,
      cancelable: true,
    }),
  )
}

async function type(target: HTMLElement, digits: string) {
  for (const digit of digits) {
    // eslint-disable-next-line no-await-in-loop
    await act(() => beforeInput(target, digit))
  }
}

async function typeDate(which: 'start' | 'end', month: string, day: string, year: string) {
  await focus(which, 'month')
  await type(seg(which, 'month'), month)
  await type(seg(which, 'day'), day)
  await type(seg(which, 'year'), year)
}

describe('<DateRangePicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders the control group and two inputs named "Start date" and "End date"', async () => {
      await render(<Range />)
      expect(screen.getByRole('group', { name: 'Stay' })).toBe(screen.getByTestId('control'))
      expect(screen.getByRole('group', { name: 'Start date' })).toBe(screen.getByTestId('start'))
      expect(screen.getByRole('group', { name: 'End date' })).toBe(screen.getByTestId('end'))
    })

    it('hides the separator from assistive technology', async () => {
      await render(<Range />)
      expect(screen.getByTestId('separator')).toHaveAttribute('aria-hidden', 'true')
    })

    it('names the trigger "Choose dates", and with a range "Change dates, <start> to <end>"', async () => {
      const { setProps } = await render(<Range rootProps={{ value: null }} />)
      expect(trigger()).toHaveAccessibleName('Choose dates')
      await setProps({ rootProps: { value: { start: '2026-11-03', end: '2026-11-06' } } })
      expect(trigger()).toHaveAccessibleName(
        'Change dates, Tuesday, November 3, 2026 to Friday, November 6, 2026',
      )
    })

    it('names the popup "Choose dates" and the calendar group by it', async () => {
      const { user } = await render(<Range />)
      await user.click(trigger())
      const popup = await screen.findByRole('dialog', { name: 'Choose dates' })
      expect(within(popup).getByRole('grid')).toHaveAttribute('aria-multiselectable', 'true')
    })

    it('names the control by the Field label', async () => {
      await render(<Range field />)
      expect(screen.getByRole('group', { name: 'Stay' })).toBe(screen.getByTestId('control'))
    })
  })

  describe('opening', () => {
    it('opens from the trigger and focuses today when empty', async () => {
      const { user } = await render(<Range />)
      await user.click(trigger())
      expect(await screen.findByRole('dialog')).toBeVisible()
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
    })

    it('focuses the start of the range, and shows its month, when a range is set', async () => {
      const { user } = await render(
        <Range rootProps={{ defaultValue: { start: '2026-12-03', end: '2026-12-06' } }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(heading()).toBe('December 2026')
      await waitFor(() => expect(cell('2026-12-03')).toHaveFocus())
      expect(cell('2026-12-05')).toHaveAttribute('aria-selected', 'true')
    })

    it('opens with Alt+ArrowDown on an end segment and returns focus there on Escape', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onOpenChange }} />)
      await focus('end', 'day')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(seg('end', 'day')).toHaveFocus()
    })

    it('shows two months with visibleMonths={2}', async () => {
      const { user } = await render(<Range rootProps={{ visibleMonths: 2 }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(heading()).toBe('November 2026')
      expect(screen.getByTestId('heading-2').textContent).toBe('December 2026')
    })
  })

  describe('paging', () => {
    it.each([
      { pageBehavior: 'visible', first: 'January 2027', second: 'February 2027' },
      { pageBehavior: 'single', first: 'December 2026', second: 'January 2027' },
    ])('moves $pageBehavior: both months page by $pageBehavior on Next', async (row) => {
      const { user } = await render(
        <Range rootProps={{ visibleMonths: 2, pageBehavior: row.pageBehavior }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByRole('button', { name: 'Next month' }))
      expect(heading()).toBe(row.first)
      expect(screen.getByTestId('heading-2').textContent).toBe(row.second)
    })
  })

  describe('selecting a range in the calendar', () => {
    it('keeps the popup open after the first press and does not report a partial range', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      expect(dialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe('From Tuesday, November 10, 2026, choose the end date')
      expect(texts('start')).toEqual(['', '', ''])
    })

    it('commits on the second press, writes both inputs, closes and returns focus to the trigger', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange, onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      onOpenChange.mockClear()
      await user.click(cell('2026-11-14'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-14' })
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts('start')).toEqual(['11', '10', '2026'])
      expect(texts('end')).toEqual(['11', '14', '2026'])
      expect(trigger()).toHaveFocus()
    })

    it('orders the two presses when the second is earlier', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-14'))
      await user.click(cell('2026-11-10'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-14' })
    })

    it('keeps the popup open after the second press with closeOnSelect={false}', async () => {
      const { user } = await render(<Range rootProps={{ closeOnSelect: false }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-14'))
      expect(dialog()).toBeVisible()
      expect(texts('end')).toEqual(['11', '14', '2026'])
    })

    it('cancels the pending start with the first Escape and closes with the second', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      expect(status()).toContain('choose the end date')
      onOpenChange.mockClear()
      await user.keyboard('{Escape}')
      expect(dialog()).toBeVisible()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(status()).toBe('Range selection canceled')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
      expect(trigger()).toHaveFocus()
    })

    it('discards a pending start when the popup closes and keeps the committed range', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range
          rootProps={{
            defaultValue: { start: '2026-11-03', end: '2026-11-06' },
            onValueChange,
          }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-20'))
      await user.click(screen.getByTestId('blank'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(texts('start')).toEqual(['11', '3', '2026'])
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(status()).toBe('')
      await user.click(cell('2026-11-12'))
      expect(status()).toContain('choose the end date')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('does not close when a segment is pressed with a start pending', async () => {
      const { user } = await render(<Range />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      await user.click(seg('end', 'month'))
      expect(dialog()).toBeVisible()
    })

    it('passes the pending start to isDateUnavailable as the anchor', async () => {
      const isDateUnavailable = vi.fn((date: string, anchor: string | null) =>
        anchor === '2026-11-10' ? date === '2026-11-14' : false,
      )
      const { user } = await render(<Range rootProps={{ isDateUnavailable }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      expect(cell('2026-11-14')).toHaveAttribute('data-unavailable')
    })
  })

  describe('typing the two inputs', () => {
    it('commits only when both inputs are complete, once', async () => {
      const onValueChange = vi.fn()
      await render(<Range rootProps={{ onValueChange }} />)
      await typeDate('start', '11', '10', '2026')
      expect(onValueChange).not.toHaveBeenCalled()
      await typeDate('end', '11', '14', '2026')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-14' })
      expect(onValueChange.mock.calls[0][1].reason).toBe('type')
    })

    it('lets the end be typed first and commits when the start completes the pair', async () => {
      const onValueChange = vi.fn()
      await render(<Range rootProps={{ onValueChange }} />)
      await typeDate('end', '11', '14', '2026')
      expect(onValueChange).not.toHaveBeenCalled()
      await typeDate('start', '11', '10', '2026')
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-10', end: '2026-11-14' })
    })

    it('shows an error and does not swap or commit an end typed before the start', async () => {
      const onValueChange = vi.fn()
      await render(<Range field rootProps={{ onValueChange }} />)
      await typeDate('start', '11', '14', '2026')
      await typeDate('end', '11', '10', '2026')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('end', 'day')).toHaveAttribute('aria-invalid', 'true')
      expect(texts('start')).toEqual(['11', '14', '2026'])
      expect(texts('end')).toEqual(['11', '10', '2026'])
      await waitFor(() =>
        expect(screen.getByTestId('error')).toHaveTextContent('End date is before start date'),
      )
    })

    it('marks only the end input invalid for an end typed before the start', async () => {
      await render(<Range />)
      await typeDate('start', '11', '14', '2026')
      await typeDate('end', '11', '10', '2026')
      expect(seg('end', 'day')).toHaveAttribute('aria-invalid', 'true')
      expect(seg('start', 'day')).not.toHaveAttribute('aria-invalid', 'true')
      expect(screen.getByTestId('end')).toHaveAttribute('data-invalid')
    })

    it('commits the range and clears the error once the end is fixed', async () => {
      const onValueChange = vi.fn()
      await render(<Range field rootProps={{ onValueChange }} />)
      await typeDate('start', '11', '14', '2026')
      await typeDate('end', '11', '10', '2026')
      await type(seg('end', 'day'), '16')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-14', end: '2026-11-16' })
      expect(seg('end', 'day')).not.toHaveAttribute('aria-invalid', 'true')
      await waitFor(() => expect(screen.queryByTestId('error')).toBe(null))
      expect(seg('start', 'day')).not.toHaveAttribute('aria-invalid', 'true')
    })

    it('reports null when a committed range stops being ordered or loses a segment', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range
          rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-06' }, onValueChange }}
        />,
      )
      await focus('start', 'day')
      await user.keyboard('{Backspace}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
      expect(texts('end')).toEqual(['11', '6', '2026'])
    })

    it('flags a committed range whose start is moved after the end', async () => {
      const onValueChange = vi.fn()
      await render(
        <Range
          rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-06' }, onValueChange }}
        />,
      )
      await focus('start', 'day')
      await type(seg('start', 'day'), '09')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(seg('end', 'day')).toHaveAttribute('aria-invalid', 'true')
    })

    it('follows the typed start with the calendar month', async () => {
      const { user } = await render(<Range />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(seg('start', 'month'))
      await type(seg('start', 'month'), '03')
      await type(seg('start', 'year'), '2027')
      await waitFor(() => expect(heading()).toBe('March 2027'))
    })

    it('shows the typed range in the calendar', async () => {
      const { user } = await render(<Range />)
      await typeDate('start', '11', '10', '2026')
      await typeDate('end', '11', '14', '2026')
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(cell('2026-11-12')).toHaveAttribute('aria-selected', 'true')
    })

    it('clears both inputs with Clear and focuses the first start segment', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range
          rootProps={{ defaultValue: { start: '2026-11-03', end: '2026-11-06' }, onValueChange }}
        />,
      )
      await user.click(screen.getByTestId('clear'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(texts('start')).toEqual(['', '', ''])
      expect(texts('end')).toEqual(['', '', ''])
      await waitFor(() => expect(seg('start', 'month')).toHaveFocus())
    })
  })

  describe('presets', () => {
    it('resolves a function preset against `today`, sets both inputs and closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range presets rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByTestId('week'))
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: '2026-11-07', end: '2026-11-13' })
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts('end')).toEqual(['11', '13', '2026'])
    })

    it('marks the preset equal to the value as selected', async () => {
      const { user } = await render(
        <Range presets rootProps={{ defaultValue: { start: '2026-12-24', end: '2026-12-26' } }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getByTestId('fixed')).toHaveAttribute('data-selected')
      expect(screen.getByTestId('week')).not.toHaveAttribute('data-selected')
    })

    it('replaces a pending start when a preset is chosen', async () => {
      const { user } = await render(<Range presets />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      await user.click(screen.getByTestId('fixed'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts('start')).toEqual(['12', '24', '2026'])
    })
  })

  describe('Field and Form', () => {
    it('submits start and end under name-start and name-end, once each', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Range
            rootProps={{
              name: 'stay',
              defaultValue: { start: '2026-11-03', end: '2026-11-06' },
            }}
          />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(Array.from(new FormData(form).entries())).toEqual([
        ['stay-start', '2026-11-03'],
        ['stay-end', '2026-11-06'],
      ])
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-10'))
      await user.click(cell('2026-11-12'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(Array.from(new FormData(form).entries())).toEqual([
        ['stay-start', '2026-11-10'],
        ['stay-end', '2026-11-12'],
      ])
      expect(hiddenInputs().length).toBeGreaterThanOrEqual(2)
    })

    it('marks the Field filled only when both ends exist', async () => {
      const { user } = await render(<Range field />)
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
      await typeDate('start', '11', '10', '2026')
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
      await typeDate('end', '11', '14', '2026')
      await waitFor(() => expect(screen.getByTestId('field')).toHaveAttribute('data-filled'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
      await user.click(screen.getByTestId('clear'))
      await waitFor(() => expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled'))
    })

    it('does not touch the Field when focus moves from an input into the popup, and does when it leaves the control', async () => {
      const { user } = await render(<Range field />)
      await user.click(seg('start', 'month'))
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-touched')
      await user.click(screen.getByTestId('blank'))
      await waitFor(() => expect(dialog()).toBe(null))
      await user.click(seg('start', 'month'))
      await user.click(screen.getByTestId('outside'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    })

    it('marks the segments invalid when the Field is invalid', async () => {
      await render(<Range rootProps={{ invalid: true }} />)
      expect(seg('start', 'month')).toHaveAttribute('aria-invalid', 'true')
      expect(seg('end', 'month')).toHaveAttribute('aria-invalid', 'true')
    })

    it('requires a range through the validity input', async () => {
      await render(<Range rootProps={{ required: true, name: 'stay' }} />)
      const required = Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden]'))
      expect(required.some((input) => input.required && !input.validity.valid)).toBe(true)
    })
  })

  describe('server rendering', () => {
    it('renders both inputs and the hidden inputs with a value on the server', async () => {
      await renderToString(
        <Range
          rootProps={{ name: 'stay', defaultValue: { start: '2026-11-03', end: '2026-11-06' } }}
        />,
      )
      expect(texts('start')).toEqual(['11', '3', '2026'])
      expect(texts('end')).toEqual(['11', '6', '2026'])
      expect(dialog()).toBe(null)
    })
  })
})
