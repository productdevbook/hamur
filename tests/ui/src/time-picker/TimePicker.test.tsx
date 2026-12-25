import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TimePicker } from '@base-ui/react/time-picker'
import { Field } from '@base-ui/react/field'
import { createRenderer } from '#test-utils'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of TimePicker (`docs/design/log/time-picker-research.md`). Written once in
 * the neutral form and run on every adapter. Every test pins `locale` and `now`, so nothing
 * depends on the clock or the machine's locale. The field's own behavior (typing, segments) is
 * tested in `time-field/TimeField.test.tsx`; this file tests what the composition adds.
 */

const NOW = '10:10'

function Picker(props: {
  rootProps?: Record<string, any>
  listProps?: Record<string, any>
  list?: boolean
  columns?: boolean
  presets?: boolean
  field?: boolean
}) {
  const { rootProps = {}, listProps = {}, list = true, columns = false, presets, field } = props
  const picker = (
    <TimePicker.Root locale="en-US" now={NOW} {...rootProps}>
      <TimePicker.Control data-testid="control" {...(field ? {} : { 'aria-label': 'Start' })}>
        <TimePicker.Input data-testid="input" />
        <TimePicker.Clear data-testid="clear" />
        <TimePicker.Trigger data-testid="trigger">Open</TimePicker.Trigger>
      </TimePicker.Control>
      <TimePicker.Portal>
        <TimePicker.Positioner>
          <TimePicker.Popup data-testid="popup">
            {presets ? (
              <TimePicker.Preset data-testid="noon" value="12:00">
                Noon
              </TimePicker.Preset>
            ) : null}
            {list ? <TimePicker.List data-testid="list" {...listProps} /> : null}
            {columns ? <TimePicker.Columns data-testid="columns" /> : null}
            <TimePicker.Close>Done</TimePicker.Close>
          </TimePicker.Popup>
        </TimePicker.Positioner>
      </TimePicker.Portal>
    </TimePicker.Root>
  )
  return (
    <div>
      {field ? (
        <Field.Root name="start" data-testid="field">
          <Field.Label>Start</Field.Label>
          {picker}
        </Field.Root>
      ) : (
        picker
      )}
      <button type="button" data-testid="outside">
        outside
      </button>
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

function option(value: string, listbox?: string): HTMLElement {
  const scope = listbox ? `[role="listbox"][data-type="${listbox}"] ` : ''
  const found = document.querySelector<HTMLElement>(
    `${scope}[role="option"][data-value="${value}"]`,
  )
  if (!found) {
    throw new Error(`No option ${value}`)
  }
  return found
}

const trigger = () => screen.getByTestId('trigger')
const dialog = () => screen.queryByRole('dialog')
const texts = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.value,
  )

async function focus(type: string) {
  await act(() => seg(type).focus())
  expect(seg(type)).toHaveFocus()
}

describe('<TimePicker />', () => {
  const { render } = createRenderer()

  describe('roles and ARIA', () => {
    it('names the trigger "Choose time", and with a time "Change time, <time>"', async () => {
      const { setProps } = await render(<Picker rootProps={{ value: null }} />)
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).toHaveAccessibleName('Choose time')
      await setProps({ rootProps: { value: '21:30' } })
      expect(trigger()).toHaveAccessibleName('Change time, 9:30 PM')
    })

    it('opens a non-modal dialog "Choose time" with a listbox "Times"', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      const popup = await screen.findByRole('dialog', { name: 'Choose time' })
      expect(popup).not.toHaveAttribute('aria-modal', 'true')
      const list = screen.getByRole('listbox', { name: 'Times' })
      expect(list).toHaveAttribute('aria-orientation', 'vertical')
    })

    it('marks every option with aria-selected and one tab stop', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '09:30' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      const options = screen.getAllByRole('option')
      expect(options).toHaveLength(48)
      expect(options.every((element) => element.hasAttribute('aria-selected'))).toBe(true)
      expect(option('09:30')).toHaveAttribute('aria-selected', 'true')
      expect(option('09:30')).toHaveAttribute('data-selected')
      expect(options.filter((element) => element.getAttribute('tabindex') === '0')).toHaveLength(1)
      expect(option('09:30')).toHaveTextContent('9:30 AM')
    })

    it('runs the times from min to max', async () => {
      const { user } = await render(<Picker rootProps={{ min: '09:00', max: '17:00' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      const values = screen
        .getAllByRole('option')
        .map((element) => element.getAttribute('data-value'))
      expect(values[0]).toBe('09:00')
      expect(values[values.length - 1]).toBe('17:00')
      expect(values).toHaveLength(17)
    })

    it('runs the times of a range that wraps across midnight from min through midnight to max', async () => {
      const { user } = await render(<Picker rootProps={{ min: '22:00', max: '01:00' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(
        screen.getAllByRole('option').map((element) => element.getAttribute('data-value')),
      ).toEqual(['22:00', '22:30', '23:00', '23:30', '00:00', '00:30', '01:00'])
    })

    it('blocks submission of an unavailable time', async () => {
      await render(
        <form data-testid="form">
          <Picker
            rootProps={{
              name: 'time',
              defaultValue: '12:00',
              isTimeUnavailable: (time: string) => time === '12:00',
            }}
          />
        </form>,
      )
      expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(false)
    })

    it('marks the times isTimeUnavailable rules out unavailable', async () => {
      const { user } = await render(
        <Picker rootProps={{ isTimeUnavailable: (time: string) => time === '12:00' }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(option('12:00')).toHaveAttribute('aria-disabled', 'true')
      expect(option('12:00')).toHaveAttribute('data-unavailable')
      expect(option('12:30')).not.toHaveAttribute('aria-disabled')
    })

    it('leaves unavailable times out with hideUnavailable', async () => {
      const { user } = await render(
        <Picker
          rootProps={{
            min: '09:00',
            max: '10:30',
            isTimeUnavailable: (time: string) => time === '09:30',
          }}
          listProps={{ hideUnavailable: true }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(
        screen.getAllByRole('option').map((element) => element.getAttribute('data-value')),
      ).toEqual(['09:00', '10:00', '10:30'])
    })
  })

  describe('opening', () => {
    it('opens from the trigger and focuses the first time at or after now', async () => {
      const { user } = await render(<Picker />)
      expect(dialog()).toBe(null)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
    })

    it('focuses the selected time when there is a value', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '14:00' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('14:00')).toHaveFocus())
    })

    it('opens with Alt+ArrowDown on a segment', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await focus('hour')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
    })

    it('does not open when read only', async () => {
      const { user } = await render(<Picker rootProps={{ readOnly: true }} />)
      expect(trigger()).toHaveAttribute('aria-disabled', 'true')
      await user.click(trigger())
      expect(dialog()).toBe(null)
    })
  })

  describe('the List', () => {
    it('picks a time with a press, fills the segments and closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(option('14:30'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('14:30')
      expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(texts()).toEqual(['2', '30', 'PM'])
      await waitFor(() => expect(trigger()).toHaveFocus())
    })

    it('moves with the arrow keys, Home and End, and picks with Enter', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
      await user.keyboard('{ArrowDown}')
      expect(option('11:00')).toHaveFocus()
      expect(option('11:00')).toHaveAttribute('data-highlighted')
      await user.keyboard('{ArrowUp}{ArrowUp}')
      expect(option('10:00')).toHaveFocus()
      await user.keyboard('{End}')
      expect(option('23:30')).toHaveFocus()
      await user.keyboard('{Home}')
      expect(option('00:00')).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(onValueChange.mock.calls[0][0]).toBe('00:00')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    })

    it('skips unavailable times with the arrow keys and ignores a press on one', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker
          rootProps={{ onValueChange, isTimeUnavailable: (time: string) => time === '11:00' }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
      await user.keyboard('{ArrowDown}')
      expect(option('11:30')).toHaveFocus()
      await user.click(option('11:00'))
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('moves to the time typed', async () => {
      const { user } = await render(<Picker />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
      await user.keyboard('3')
      expect(option('15:00')).toHaveFocus()
    })

    it('keeps it open after a pick with closeOnSelect false', async () => {
      const { user } = await render(<Picker rootProps={{ closeOnSelect: false }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(option('14:30'))
      expect(dialog()).not.toBe(null)
      expect(option('14:30')).toHaveAttribute('aria-selected', 'true')
    })

    it('closes with Escape and returns focus to the trigger without a change', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await waitFor(() => expect(option('10:30')).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      await waitFor(() => expect(trigger()).toHaveFocus())
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('follows step', async () => {
      const { user } = await render(<Picker listProps={{ step: 3600 }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getAllByRole('option')).toHaveLength(24)
    })
  })

  describe('the Columns', () => {
    it('renders a listbox per segment named by its unit, in the field order', async () => {
      const { user } = await render(<Picker list={false} columns />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getByTestId('columns')).toHaveAttribute('role', 'group')
      expect(
        screen.getAllByRole('listbox').map((element) => element.getAttribute('aria-label')),
      ).toEqual(['Hours', 'Minutes', 'AM/PM'])
    })

    it('keeps hours and periods available for a window between whole minutes', async () => {
      const { user } = await render(
        <Picker
          list={false}
          columns
          rootProps={{ granularity: 'second', min: '09:00:15', max: '09:00:45' }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(option('9', 'hour')).not.toHaveAttribute('aria-disabled', 'true')
      expect(option('0', 'dayPeriod')).not.toHaveAttribute('aria-disabled', 'true')
      expect(option('8', 'hour')).toHaveAttribute('aria-disabled', 'true')
      expect(option('1', 'dayPeriod')).toHaveAttribute('aria-disabled', 'true')
    })

    it('shows no AM/PM column in a 24-hour locale', async () => {
      const { user } = await render(<Picker list={false} columns rootProps={{ locale: 'en-GB' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getAllByRole('listbox')).toHaveLength(2)
      expect(option('23', 'hour')).toHaveTextContent('23')
    })

    it.each([
      { min: undefined, max: undefined, expected: '09:15:30.000' },
      { min: '09:15:30.125', max: '09:15:30.250', expected: '09:15:30.125' },
    ])('completes milliseconds as $expected without a fourth column', async (bounds) => {
      const { min, max, expected } = bounds
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker
          list={false}
          columns
          rootProps={{ hourCycle: 24, granularity: 'millisecond', min, max, onValueChange }}
        />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      expect(screen.getAllByRole('listbox')).toHaveLength(3)
      await user.click(option('9', 'hour'))
      await user.click(option('15', 'minute'))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(option('30', 'second'))
      expect(onValueChange.mock.calls[0]?.[0]).toBe(expected)
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('sets each segment and moves on, and closes once the last column completes the time', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker list={false} columns rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(option('9', 'hour'))
      expect(seg('hour')).toHaveValue('9')
      await waitFor(() =>
        expect(document.activeElement?.closest('[role="listbox"]')).toHaveAttribute(
          'data-type',
          'minute',
        ),
      )
      await user.click(option('45', 'minute'))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(dialog()).not.toBe(null)
      await user.click(option('1', 'dayPeriod'))
      expect(onValueChange.mock.calls[0][0]).toBe('21:45')
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('moves between columns with Left and Right', async () => {
      const { user } = await render(
        <Picker list={false} columns rootProps={{ defaultValue: '09:15' }} />,
      )
      await user.click(trigger())
      await screen.findByRole('dialog')
      await act(() => option('9', 'hour').focus())
      await user.keyboard('{ArrowRight}')
      expect(option('15', 'minute')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(option('9', 'hour')).toHaveFocus()
    })
  })

  describe('presets', () => {
    it('picks a preset and closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker presets rootProps={{ onValueChange }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(screen.getByTestId('noon'))
      expect(onValueChange.mock.calls[0][0]).toBe('12:00')
      await waitFor(() => expect(dialog()).toBe(null))
    })
  })

  describe('forms', () => {
    it('names the control by the Field label', async () => {
      await render(<Picker field rootProps={{ name: 'start' }} />)
      expect(screen.getByRole('group', { name: /Start/ })).toBe(screen.getByTestId('control'))
    })

    it('submits the value through the hidden input', async () => {
      const { user } = await render(<Picker field rootProps={{ name: 'start' }} />)
      await user.click(trigger())
      await screen.findByRole('dialog')
      await user.click(option('08:00'))
      expect(document.querySelector<HTMLInputElement>('input[name="start"]')).toHaveValue('08:00')
    })

    it('fires no value change from typing an incomplete time', async () => {
      const onValueChange = vi.fn()
      await render(<Picker rootProps={{ onValueChange }} />)
      await focus('hour')
      fireEvent(
        seg('hour'),
        new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: '9',
          bubbles: true,
          cancelable: true,
        }),
      )
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
