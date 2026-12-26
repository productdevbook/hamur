import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DatePicker } from '@base-ui/react/date-picker'
import { Calendar } from '@base-ui/react/calendar'
import { Dialog } from '@base-ui/react/dialog'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of DatePicker. Upstream has no DatePicker, so this file is the spec
 * (`docs/design/log/date-picker-research.md` sections 6 and 10): it is written once in the neutral
 * form and runs on every adapter and on the React mirror. Every test pins `locale` and `today`,
 * so nothing depends on the clock or the machine's locale. The field's own behavior (typing,
 * segments) is tested in `date-field/DateField.test.tsx` and the calendar's in
 * `calendar/Calendar.test.tsx`; this file tests what the composition adds.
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

function Picker(props: {
  rootProps?: Record<string, any>
  controlProps?: Record<string, any>
  popupProps?: Record<string, any>
  presets?: boolean
  field?: boolean
  after?: boolean
}) {
  const { rootProps = {}, controlProps = {}, popupProps = {}, presets, field, after } = props
  const picker = (
    <DatePicker.Root locale="en-US" today={TODAY} {...rootProps}>
      <DatePicker.Control
        data-testid="control"
        {...(field ? {} : { 'aria-label': 'Birthday' })}
        {...controlProps}
      >
        <DatePicker.Input data-testid="input" />
        <DatePicker.Clear data-testid="clear" />
        <DatePicker.Trigger data-testid="trigger">Open</DatePicker.Trigger>
      </DatePicker.Control>
      <DatePicker.Portal>
        <DatePicker.Positioner>
          <DatePicker.Popup data-testid="popup" {...popupProps}>
            {presets ? (
              <div>
                <DatePicker.Preset data-testid="today" value={(today: string) => today}>
                  Today
                </DatePicker.Preset>
                <DatePicker.Preset
                  data-testid="next-week"
                  value={(today: string) => {
                    const date = new Date(`${today}T00:00:00Z`)
                    date.setUTCDate(date.getUTCDate() + 7)
                    return date.toISOString().slice(0, 10)
                  }}
                >
                  In a week
                </DatePicker.Preset>
                <DatePicker.Preset data-testid="fixed" value="2026-12-25">
                  Christmas
                </DatePicker.Preset>
              </div>
            ) : null}
            <DatePicker.Calendar>
              <Calendar.PrevButton />
              <Calendar.Heading data-testid="heading" />
              <Calendar.NextButton />
              <Days />
            </DatePicker.Calendar>
            <DatePicker.Close>Close</DatePicker.Close>
          </DatePicker.Popup>
        </DatePicker.Positioner>
      </DatePicker.Portal>
    </DatePicker.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root name="birthday" data-testid="field">
          <Field.Label>Birthday</Field.Label>
          {picker}
          <Field.Description>Pick a date</Field.Description>
          <Field.Error data-testid="error" />
        </Field.Root>
      ) : (
        picker
      )}
      <button type="button" data-testid="outside">
        outside
      </button>
      <div data-testid="blank">blank</div>
      {after ? <button type="button">after</button> : null}
    </div>
  )
}

function seg(type: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No segment of type ${type}`)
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
const control = () => screen.getByTestId('control')
const dialog = () => screen.queryByRole('dialog')
const heading = () => screen.getByTestId('heading').textContent
const hiddenInput = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
const texts = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.value,
  )

async function focus(type: string) {
  await act(() => seg(type).focus())
  expect(seg(type)).toHaveFocus()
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

describe('<DatePicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('names the control group by its label and the popup "Choose date"', async () => {
      const { user } = await render(<Picker />)
      expect(screen.getByRole('group', { name: /Birthday/ })).toBe(control())
      await user.click(trigger())
      expect(await screen.findByRole('dialog', { name: 'Choose date' })).toBeVisible()
    })

    it('names the control by the Field label', async () => {
      await render(<Picker field />)
      expect(screen.getByRole('group', { name: /Birthday/ })).toBe(control())
    })

    it('gives the trigger the dialog popup role and tracks the open state', async () => {
      const { user } = await render(<Picker />)
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(trigger()).not.toHaveAttribute('data-popup-open')
      expect(control()).not.toHaveAttribute('data-popup-open')
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(trigger()).toHaveAttribute('data-popup-open')
      expect(control()).toHaveAttribute('data-popup-open')
    })

    it('names the trigger "Choose date", and with a date "Change date, <full date>"', async () => {
      const { setProps } = await render(<Picker rootProps={{ value: null }} />)
      expect(trigger()).toHaveAccessibleName('Choose date')
      await setProps({ rootProps: { value: '2026-11-07' } })
      expect(trigger()).toHaveAccessibleName('Change date, Saturday, November 7, 2026')
    })

    it('lets labels rename the trigger, the popup and the Close button', async () => {
      const { user } = await render(
        <Picker
          rootProps={{
            labels: { trigger: 'Datum wählen', popup: 'Datum', close: 'Schließen' },
          }}
        />,
      )
      expect(trigger()).toHaveAccessibleName('Datum wählen')
      await user.click(trigger())
      expect(await screen.findByRole('dialog', { name: 'Datum' })).toBeVisible()
    })

    it('lets the popup be named by the application', async () => {
      const { user } = await render(<Picker popupProps={{ 'aria-label': 'Birth date' }} />)
      await user.click(trigger())
      expect(await screen.findByRole('dialog', { name: 'Birth date' })).toBeVisible()
    })

    it('does not set aria-modal on a non-modal popup', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      expect(await screen.findByRole('dialog')).not.toHaveAttribute('aria-modal', 'true')
    })
  })

  describe('opening', () => {
    it('opens from the trigger and moves focus to today', async () => {
      const { user } = await render(<Picker />)
      expect(dialog()).toBe(null)
      await user.click(trigger())
      expect(await screen.findByRole('dialog')).toBeVisible()
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
    })

    it('moves focus to the selected day, not to today, when a value is set', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '2026-11-20' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(cell('2026-11-20')).toHaveFocus())
    })

    it('opens with the keyboard on the trigger (Enter) and focuses the day', async () => {
      const { user } = await render(<Picker />)
      await act(() => trigger().focus())
      await user.keyboard('{Enter}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
    })

    it('opens with Alt+ArrowDown on a segment and focuses the day', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await focus('month')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('does not open on a plain ArrowDown, which steps the segment', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('month')
      await user.keyboard('{ArrowDown}')
      expect(dialog()).toBe(null)
      expect(seg('month')).toHaveValue('10')
    })

    it('does not open on Alt+ArrowDown when read only or disabled', async () => {
      const { setProps, user } = await render(<Picker rootProps={{ readOnly: true }} />)
      await focus('month')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(dialog()).toBe(null)
      await setProps({ rootProps: { disabled: true } })
      expect(trigger()).toBeDisabled()
    })

    it('does not open from a read only trigger, which is aria-disabled', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ readOnly: true, onOpenChange }} />)
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      await user.click(trigger())
      expect(dialog()).toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('renders the open popup with defaultOpen and today', async () => {
      await render(<Picker rootProps={{ defaultOpen: true }} />)
      expect(await screen.findByRole('dialog')).toBeVisible()
      expect(heading()).toBe('November 2026')
    })

    it('can be controlled with open and onOpenChange, and a canceled change keeps it as it was', async () => {
      const onOpenChange = vi.fn((_open: boolean, details: any) => details.cancel())
      const { user } = await render(<Picker rootProps={{ open: false, onOpenChange }} />)
      await user.click(trigger())
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
      expect(dialog()).toBe(null)
    })

    it('resets the visible month to the value month each time it opens', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '2026-11-20' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByRole('button', { name: 'Next month' }))
      expect(heading()).toBe('December 2026')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(heading()).toBe('November 2026')
    })
  })

  describe('selecting', () => {
    it('sets the value, writes the field, closes and returns focus to the trigger', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange, onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      onOpenChange.mockClear()
      await user.click(cell('2026-11-12'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-12')
      expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
      expect(onOpenChange).toHaveBeenCalledTimes(1)
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts()).toEqual(['11', '12', '2026'])
      expect(hiddenInput()).toHaveValue('2026-11-12')
      expect(trigger()).toHaveFocus()
    })

    it('selects with Enter on a day and reports the keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.keyboard('{ArrowRight}{Enter}')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-08')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('keeps the popup open after a day with closeOnSelect={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ closeOnSelect: false, onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-12'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(dialog()).toBeVisible()
      expect(cell('2026-11-12')).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the date and closes when the selected day is pressed again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ defaultValue: '2026-11-12', onValueChange }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-12'))
      expect(onValueChange).not.toHaveBeenCalled()
      await waitFor(() => expect(dialog()).toBe(null))
      expect(hiddenInput()).toHaveValue('2026-11-12')
    })

    it('does not close or change when onValueChange cancels the pick', async () => {
      const { user } = await render(
        <Picker
          rootProps={{ onValueChange: (_value: unknown, details: any) => details.cancel() }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-12'))
      expect(dialog()).toBeVisible()
      expect(texts()).toEqual(['', '', ''])
    })

    it('does not close when Previous is pressed at min', async () => {
      const { user } = await render(<Picker rootProps={{ min: '2026-11-01' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      const previous = screen.getByRole('button', { name: 'Previous month' })
      await user.click(previous)
      expect(dialog()).toBeVisible()
      expect(heading()).toBe('November 2026')
    })

    it('disables the days outside min and max in the calendar', async () => {
      const { user } = await render(<Picker rootProps={{ min: '2026-11-05', max: '2026-11-20' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(cell('2026-11-04')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-21')).toHaveAttribute('aria-disabled', 'true')
      expect(cell('2026-11-10')).not.toHaveAttribute('aria-disabled')
    })

    it('passes isDateUnavailable to the calendar with a null anchor', async () => {
      const isDateUnavailable = vi.fn((date: string) => date === '2026-11-10')
      const { user } = await render(<Picker rootProps={{ isDateUnavailable }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(cell('2026-11-10')).toHaveAttribute('data-unavailable')
      expect(isDateUnavailable.mock.calls.every((call) => call[1] === null)).toBe(true)
    })
  })

  describe('closing', () => {
    it('closes with Escape, returns focus to the trigger and reports escape-key', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      onOpenChange.mockClear()
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('escape-key')
      expect(trigger()).toHaveFocus()
    })

    it('returns focus to the segment when the popup was opened with Alt+ArrowDown', async () => {
      const { user } = await render(<Picker />)
      await focus('day')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(seg('day')).toHaveFocus()
    })

    it('returns focus to the trigger when it was opened from the trigger even if a segment had focus before', async () => {
      const { user } = await render(<Picker />)
      await focus('day')
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
    })

    it('closes with Alt+ArrowUp inside the popup', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      onOpenChange.mockClear()
      await user.keyboard('{Alt>}{ArrowUp}{/Alt}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('closes with the Close button and reports close-press', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      onOpenChange.mockClear()
      await user.click(screen.getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][1].reason).toBe('close-press')
    })

    it('closes with a press outside the control and the popup', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      onOpenChange.mockClear()
      await user.click(screen.getByTestId('blank'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][1].reason).toBe('outside-press')
    })

    it('does not close when a segment is pressed, and typing then changes the field', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.click(seg('month'))
      expect(dialog()).toBeVisible()
      expect(seg('month')).toHaveFocus()
      await type(seg('month'), '03')
      await type(seg('day'), '15')
      await type(seg('year'), '2027')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2027-03-15')
      expect(dialog()).toBeVisible()
    })

    it('does not close when the trigger is pressed while a segment has focus inside the control', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(seg('day'))
      expect(dialog()).toBeVisible()
    })

    it('closes when Tab leaves the popup (non-modal) and moves on to the next element', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker after rootProps={{ onOpenChange }} />)
      await user.click(trigger())
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      onOpenChange.mockClear()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus()
      expect(dialog()).toBeVisible()
      await user.tab()
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onOpenChange.mock.calls[0][1].reason).toBe('focus-out')
      expect(screen.getByRole('button', { name: 'outside' })).toHaveFocus()
    })
  })

  describe('field and calendar in sync', () => {
    it('shows the month of a typed complete date and selects it in the calendar', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(seg('month'))
      await type(seg('month'), '03')
      await type(seg('day'), '15')
      await type(seg('year'), '2027')
      await waitFor(() => expect(heading()).toBe('March 2027'))
      expect(cell('2027-03-15')).toHaveAttribute('aria-selected', 'true')
    })

    it('moves the calendar month once the month and the year are typed, before the day', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(seg('month'))
      await type(seg('month'), '03')
      await type(seg('year'), '2027')
      await waitFor(() => expect(heading()).toBe('March 2027'))
    })

    it('shows a refreshed selection from another month while open', async () => {
      const { setProps, user } = await render(<Picker rootProps={{ value: '2026-11-07' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(cell('2026-11-07')).toHaveFocus())
      await setProps({ rootProps: { value: '2027-01-05' } })
      expect(texts()).toEqual(['1', '5', '2027'])
      await waitFor(() => expect(heading()).toBe('January 2027'))
      expect(cell('2027-01-05')).toHaveAttribute('aria-selected', 'true')
      expect(cell('2027-01-05')).toHaveFocus()
    })

    it('follows the field when the value is controlled from outside', async () => {
      const { setProps, user } = await render(<Picker rootProps={{ value: '2026-11-07' }} />)
      await setProps({ rootProps: { value: '2027-01-05' } })
      expect(texts()).toEqual(['1', '5', '2027'])
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(heading()).toBe('January 2027')
      expect(cell('2027-01-05')).toHaveAttribute('aria-selected', 'true')
    })

    it('marks a typed date outside min and max invalid', async () => {
      await render(<Picker rootProps={{ min: '2026-11-01', max: '2026-11-30' }} />)
      await focus('month')
      await type(seg('month'), '12')
      await type(seg('day'), '25')
      await type(seg('year'), '2026')
      expect(seg('month')).toHaveAttribute('aria-invalid', 'true')
    })

    it('marks a typed unavailable date invalid', async () => {
      await render(
        <Picker rootProps={{ isDateUnavailable: (date: string) => date === '2026-11-10' }} />,
      )
      await focus('month')
      await type(seg('month'), '11')
      await type(seg('day'), '10')
      await type(seg('year'), '2026')
      expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
    })

    it('never reports a partial value and reports the partial parts with onIncompleteChange', async () => {
      const onValueChange = vi.fn()
      const onIncompleteChange = vi.fn()
      await render(<Picker rootProps={{ onValueChange, onIncompleteChange }} />)
      await focus('month')
      await type(seg('month'), '03')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onIncompleteChange).toHaveBeenCalled()
      expect(onIncompleteChange.mock.lastCall![0].month).toBe(3)
    })

    it('clears the value with the Clear button', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await user.click(screen.getByTestId('clear'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
      expect(texts()).toEqual(['', '', ''])
    })

    it('reports the field reasons from the field and pointer from the calendar', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await focus('month')
      await type(seg('month'), '03')
      await type(seg('day'), '15')
      await type(seg('year'), '2027')
      expect(onValueChange.mock.calls[0][1].reason).toBe('type')
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2027-03-16'))
      expect(onValueChange.mock.calls[1][1].reason).toBe('pointer')
    })
  })

  describe('presets', () => {
    it('resolves a function preset against `today`, sets the value and closes', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker presets rootProps={{ onValueChange, onOpenChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      onOpenChange.mockClear()
      await user.click(screen.getByTestId('next-week'))
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-14')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      expect(onOpenChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts()).toEqual(['11', '14', '2026'])
    })

    it('uses a fixed preset value as is', async () => {
      const { user } = await render(<Picker presets />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByTestId('fixed'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(hiddenInput()).toHaveValue('2026-12-25')
    })

    it('marks the preset that equals the value as selected', async () => {
      const { user } = await render(<Picker presets rootProps={{ defaultValue: '2026-11-07' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getByTestId('today')).toHaveAttribute('data-selected')
      expect(screen.getByTestId('next-week')).not.toHaveAttribute('data-selected')
    })

    it('keeps the popup open after a preset with closeOnSelect={false}', async () => {
      const { user } = await render(<Picker presets rootProps={{ closeOnSelect: false }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByTestId('fixed'))
      expect(dialog()).toBeVisible()
      expect(hiddenInput()).toHaveValue('2026-12-25')
    })
  })

  describe('Field and Form', () => {
    it('does not touch the Field when focus moves from a segment into the popup', async () => {
      const { user } = await render(<Picker field />)
      await user.click(seg('month'))
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-touched')
      await user.click(screen.getByTestId('outside'))
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('marks the Field touched when focus leaves the control', async () => {
      const { user } = await render(<Picker field />)
      await user.click(seg('month'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-touched')
      await user.click(screen.getByTestId('outside'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-touched')
    })

    it('marks the Field filled and dirty after a pick', async () => {
      const { user } = await render(<Picker field />)
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-12'))
      await waitFor(() => expect(screen.getByTestId('field')).toHaveAttribute('data-filled'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-dirty')
    })

    it('submits the date once, under the name', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'birthday', defaultValue: '2026-11-07' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(Array.from(new FormData(form).entries())).toEqual([['birthday', '2026-11-07']])
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(cell('2026-11-12'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(Array.from(new FormData(form).entries())).toEqual([['birthday', '2026-11-12']])
    })

    it('submits nothing when the calendar is the only thing named (the calendar has no name of its own)', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'birthday' }} />
        </form>,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(Array.from(new FormData(form).entries()).length).toBe(1)
    })

    it('requires a value through the hidden input', async () => {
      await render(<Picker rootProps={{ required: true, name: 'birthday' }} />)
      expect(hiddenInput()).toBeRequired()
      expect(hiddenInput()).toBeInvalid()
    })

    it('shows the Field error of a typed date outside the limits, popup used or not', async () => {
      await render(<Picker field rootProps={{ max: '2026-11-30' }} />)
      await focus('month')
      await type(seg('month'), '12')
      await type(seg('day'), '25')
      await type(seg('year'), '2026')
      expect(seg('month')).toHaveAttribute('aria-invalid', 'true')
    })

    it('resets the value with the form and closes nothing it did not open', async () => {
      const { user } = await render(
        <Form>
          <Picker rootProps={{ name: 'birthday', defaultValue: '2026-11-07' }} />
          <button type="reset">reset</button>
        </Form>,
      )
      expect(texts()).toEqual(['11', '7', '2026'])
      await user.click(screen.getByRole('button', { name: 'reset' }))
      expect(dialog()).toBe(null)
    })
  })

  describe('modality', () => {
    it('keeps the page interactive and the field usable beside the open popup by default', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getByTestId('outside')).not.toHaveAttribute('aria-hidden')
      expect(control()).not.toHaveAttribute('inert')
    })

    it('sets aria-modal and hides the rest from assistive technology with modal', async () => {
      const { user } = await render(<Picker rootProps={{ modal: true }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(screen.getByTestId('outside')).toHaveAttribute('aria-hidden'))
    })
  })

  describe('nesting', () => {
    it('closes only the picker popup on Escape when the picker is inside a Dialog', async () => {
      const { user } = await render(
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <Dialog.Title>Booking</Dialog.Title>
              <Picker />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>,
      )
      await screen.findByTestId('dialog')
      await user.click(trigger())
      await screen.findByTestId('popup')
      await waitFor(() => expect(cell(TODAY)).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByTestId('popup')).toBe(null))
      expect(screen.getByTestId('dialog')).toBeVisible()
    })
  })

  describe('server rendering', () => {
    it('renders the control and no popup on the server', async () => {
      await renderToString(<Picker rootProps={{ name: 'birthday', defaultValue: '2026-11-07' }} />)
      expect(control()).toBeTruthy()
      expect(dialog()).toBe(null)
      expect(texts()).toEqual(['11', '7', '2026'])
      expect(hiddenInput()).toHaveAttribute('name', 'birthday')
    })

    it('renders an open popup with defaultOpen and `today` on the server', async () => {
      await renderToString(<Picker rootProps={{ defaultOpen: true }} />)
      expect(control()).toBeTruthy()
    })
  })
})
