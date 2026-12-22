import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { cancelledReset } from '../neutral/formReset'
import {
  LABEL,
  TODAY,
  cell,
  heading,
  hiddenInput,
  monthLabel,
  row,
  submitted,
  wait,
} from '../week-calendar/fixtures'
import {
  Picker,
  PickerForm,
  WeekPicker,
  dialog,
  field,
  ported,
  trigger,
  value,
  valueText,
} from './fixtures'

const EMPTY_TRIGGER = /^Base UI: WeekPicker\.Trigger has no text and no accessible name/

const labelledName = (element: HTMLElement) =>
  element
    .getAttribute('aria-labelledby')!
    .split(' ')
    .map((id) => element.ownerDocument.getElementById(id)!.textContent)
    .join(' ')

function expectNamedByLabelAndText(element: HTMLElement, text: string) {
  expect(element.getAttribute('aria-labelledby')!.split(' ')).toEqual([
    screen.getByTestId('label').id,
    element.id,
  ])
  expect(labelledName(element)).toBe(`${LABEL} ${text}`)
}

async function open(user: any) {
  await user.click(trigger())
  return screen.findByRole('dialog')
}

describe.skipIf(!ported)('<WeekPicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('renders the Trigger as a button with aria-haspopup="dialog" and aria-expanded="false"', async () => {
      await render(<Picker />)
      expect(trigger().tagName).toBe('BUTTON')
      expect(trigger()).toHaveAttribute('type', 'button')
      expect(trigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
      expect(dialog()).toBe(null)
    })

    it('shows "Choose week" with data-placeholder when empty and names the Trigger with the Field label', async () => {
      await render(<Picker />)
      expect(value().textContent).toBe('Choose week')
      expect(value()).toHaveAttribute('data-placeholder')
      expect(trigger()).toHaveAttribute('data-placeholder')
      expectNamedByLabelAndText(trigger(), 'Choose week')
    })

    it('shows the chosen week and names the Trigger with it', async () => {
      await render(<Picker rootProps={{ defaultValue: '2026-11-11' }} />)
      const text = valueText('2026-11-08', '2026-11-14', 46)
      expect(value().textContent).toBe(text)
      expect(value()).not.toHaveAttribute('data-placeholder')
      expectNamedByLabelAndText(trigger(), text)
    })

    it('replaces the placeholder label with the placeholder prop', async () => {
      await render(<Picker valueProps={{ placeholder: 'Pick a reporting week' }} />)
      expect(value().textContent).toBe('Pick a reporting week')
      expect(value()).toHaveAttribute('data-placeholder')
    })

    it('passes the Week to a children function', async () => {
      const children = vi.fn((week: any) => (week ? `W${week.week} of ${week.weekYear}` : 'none'))
      await render(
        <Picker
          rootProps={{ defaultValue: '2026-12-31', weekRule: 'iso' }}
          valueChildren={children}
        />,
      )
      expect(value().textContent).toBe('W53 of 2026')
      expect(children).toHaveBeenLastCalledWith({
        start: '2026-12-28',
        end: '2027-01-03',
        weekYear: 2026,
        week: 53,
      })
    })

    it('passes null to a children function when empty', async () => {
      await render(<Picker valueChildren={(week: any) => (week ? 'some' : 'none')} />)
      expect(value().textContent).toBe('none')
    })

    it('lets an aria-label on the Trigger replace its name', async () => {
      await render(
        <Picker
          rootProps={{ defaultValue: '2026-11-11' }}
          triggerProps={{ 'aria-label': 'Week of the report' }}
        />,
      )
      expect(trigger()).toHaveAccessibleName('Week of the report')
    })

    it('names the Trigger by its text outside a Field', async () => {
      await render(<Picker field={false} />)
      expect(trigger()).toHaveAccessibleName('Choose week')
    })

    it('warns once for a Trigger with no text and no name', async () => {
      await expect(async () => {
        const { setProps } = await render(
          <WeekPicker.Root locale="en-US" today={TODAY}>
            <WeekPicker.Trigger data-testid="trigger" />
          </WeekPicker.Root>,
        )
        await setProps({})
        await wait(20)
      }).toWarnDev([EMPTY_TRIGGER])
    })
  })

  describe('open', () => {
    it.each([
      { name: 'a click', how: 'click' },
      { name: 'Enter', how: '{Enter}' },
      { name: 'Space', how: ' ' },
    ])('opens with $name, sets aria-expanded and aria-controls', async ({ how }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      if (how === 'click') {
        await user.click(trigger())
      } else {
        await act(() => trigger().focus())
        await user.keyboard(how)
      }
      const popup = await screen.findByRole('dialog')
      expect(trigger()).toHaveAttribute('aria-expanded', 'true')
      expect(trigger()).toHaveAttribute('aria-controls', popup.id)
      expect(trigger()).toHaveAttribute('data-popup-open')
      expect(onOpenChange.mock.calls[0][0]).toBe(true)
    })

    it('reports the trigger-press reason', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await open(user)
      expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    })

    it('names the popup "Choose week" and the calendar inside by it, and is not modal', async () => {
      const { user } = await render(<Picker />)
      const popup = await open(user)
      expect(popup).toHaveAccessibleName('Choose week')
      expect(popup).not.toHaveAttribute('aria-modal', 'true')
      expect(screen.getByRole('group', { name: 'Choose week' })).not.toBe(null)
    })

    it("shows the value's month and focuses its row", async () => {
      const { user } = await render(
        <Picker rootProps={{ weekRule: 'iso', defaultValue: '2026-12-28' }} />,
      )
      await open(user)
      expect(heading()).toBe(monthLabel('2026-12'))
      await waitFor(() => expect(row('2026-12-28')).toHaveFocus())
      expect(row('2026-12-28')).toHaveAttribute('aria-selected', 'true')
    })

    it("shows today's month and focuses the current week without a value", async () => {
      const { user } = await render(<Picker />)
      await open(user)
      expect(heading()).toBe(monthLabel('2026-11'))
      await waitFor(() => expect(row('2026-11-08')).toHaveFocus())
      expect(row('2026-11-08')).toHaveAttribute('tabindex', '0')
    })
  })

  describe('pick', () => {
    it('commits a clicked row, closes and returns focus to the Trigger with the new name', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange, onOpenChange }} />)
      await open(user)
      onOpenChange.mockClear()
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
      expect(onOpenChange.mock.calls[0][0]).toBe(false)
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
      const text = valueText('2026-11-15', '2026-11-21', 47)
      expect(value().textContent).toBe(text)
      expectNamedByLabelAndText(trigger(), text)
    })

    it('commits the focused row with Enter and reports the keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await open(user)
      await waitFor(() => expect(row('2026-11-08')).toHaveFocus())
      await user.keyboard('{ArrowDown}{Enter}')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
    })

    it('keeps the week, calls nothing and closes when the selected row is chosen again', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ name: 'week', defaultValue: '2026-11-11', onValueChange }} />,
      )
      await open(user)
      await user.click(cell('2026-11-10'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(hiddenInput()).toHaveValue('2026-11-08')
      expect(value().textContent).toBe(valueText('2026-11-08', '2026-11-14', 46))
    })

    it('stays open with closeOnSelect={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ closeOnSelect: false, onValueChange }} />)
      await open(user)
      await user.click(cell('2026-11-18'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      await wait(20)
      expect(dialog()).not.toBe(null)
      expect(row('2026-11-15')).toHaveAttribute('aria-selected', 'true')
    })
  })

  describe('dismiss', () => {
    it('closes on Escape and returns focus to the Trigger', async () => {
      const { user } = await render(<Picker />)
      await open(user)
      await waitFor(() => expect(row('2026-11-08')).toHaveFocus())
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
      expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    })

    it('closes on an outside press', async () => {
      const { user } = await render(<Picker />)
      await open(user)
      await user.click(screen.getByTestId('outside'))
      await waitFor(() => expect(dialog()).toBe(null))
    })

    it('closes with Close', async () => {
      const { user } = await render(<Picker />)
      await open(user)
      expect(screen.getByTestId('close')).toHaveAccessibleName('Close')
      await user.click(screen.getByTestId('close'))
      await waitFor(() => expect(dialog()).toBe(null))
    })
  })

  describe('form', () => {
    it('renders the hidden input while closed with the name and the first day', async () => {
      await render(<Picker rootProps={{ name: 'week', defaultValue: '2026-11-11' }} />)
      expect(dialog()).toBe(null)
      expect(hiddenInput()).toHaveAttribute('name', 'week')
      expect(hiddenInput()).toHaveValue('2026-11-08')
    })

    it('blocks an empty required submit', async () => {
      const { user } = await render(
        <PickerForm rootProps={{ required: true }} fieldProps={{ name: 'week' }} />,
      )
      expect(hiddenInput()).toBeRequired()
      expect(screen.queryByTestId('error')).toBe(null)
      await user.click(screen.getByTestId('submit'))
      expect(field()).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error')).not.toBe(null)
    })

    it('restores the default on reset', async () => {
      const { user } = await render(
        <PickerForm fieldProps={{ name: 'week' }} rootProps={{ defaultValue: '2026-11-11' }} />,
      )
      await open(user)
      await user.click(cell('2026-11-24'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(hiddenInput()).toHaveValue('2026-11-22')
      await user.click(screen.getByTestId('reset'))
      await waitFor(() => expect(hiddenInput()).toHaveValue('2026-11-08'))
      expect(value().textContent).toBe(valueText('2026-11-08', '2026-11-14', 46))
    })

    it('keeps the value when an ancestor calls preventDefault()', async () => {
      const { user } = await render(
        <PickerForm fieldProps={{ name: 'week' }} rootProps={{ defaultValue: '2026-11-11' }} />,
      )
      await open(user)
      await user.click(cell('2026-11-24'))
      await waitFor(() => expect(dialog()).toBe(null))
      expect(hiddenInput()).toHaveValue('2026-11-22')
      expect(await cancelledReset(() => user.click(screen.getByTestId('reset')))).toBe(1)
      expect(hiddenInput()).toHaveValue('2026-11-22')
    })

    it('submits one entry under the name while the calendar is open', async () => {
      const { user } = await render(
        <PickerForm fieldProps={{ name: 'week' }} rootProps={{ defaultValue: '2026-11-11' }} />,
      )
      await open(user)
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['week', '2026-11-08'],
      ])
    })
  })

  describe('Field', () => {
    it('is touched when focus leaves the Trigger and the popup, not while moving between them', async () => {
      const { user } = await render(<Picker />)
      await open(user)
      await waitFor(() => expect(row('2026-11-08')).toHaveFocus())
      expect(field()).not.toHaveAttribute('data-touched')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(dialog()).toBe(null))
      expect(trigger()).toHaveFocus()
      expect(field()).not.toHaveAttribute('data-touched')
      await user.click(screen.getByTestId('outside'))
      expect(field()).toHaveAttribute('data-touched')
    })

    it('sets data-filled and data-dirty after a pick', async () => {
      const { user } = await render(<Picker />)
      expect(field()).not.toHaveAttribute('data-filled')
      await open(user)
      await user.click(cell('2026-11-18'))
      await waitFor(() => expect(field()).toHaveAttribute('data-filled'))
      expect(field()).toHaveAttribute('data-dirty')
    })

    it.each([
      { name: 'disabled', props: { rootProps: { disabled: true } } },
      { name: 'a disabled Field', props: { fieldProps: { disabled: true } } },
    ])('disables the Trigger with $name', async ({ props }) => {
      const onOpenChange = vi.fn()
      const { user } = await render(
        <Picker {...props} rootProps={{ ...props.rootProps, onOpenChange }} />,
      )
      expect(trigger()).toBeDisabled()
      expect(trigger()).toHaveAttribute('data-disabled')
      await user.click(trigger())
      expect(dialog()).toBe(null)
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('server', () => {
    it('renders the Trigger with the week as its text and the hidden input, and no popup', async () => {
      const { container } = await renderToString(
        <Picker rootProps={{ name: 'week', defaultValue: '2026-11-11' }} />,
      )
      const button = container.querySelector<HTMLElement>('[data-testid="trigger"]')!
      expect(button.tagName).toBe('BUTTON')
      expect(button.textContent).toBe(valueText('2026-11-08', '2026-11-14', 46))
      const input = container.querySelector<HTMLInputElement>('input[type="date"]')!
      expect(input).toHaveAttribute('name', 'week')
      expect(input).toHaveValue('2026-11-08')
      expect(container.querySelector('[role="dialog"]')).toBe(null)
    })

    it('hydrates without a warning or an error and names the Trigger by the label and the week', async () => {
      const { container, hydrate } = await renderToString(
        <Picker rootProps={{ name: 'week', defaultValue: '2026-11-11' }} />,
      )
      const button = container.querySelector<HTMLElement>('[data-testid="trigger"]')!
      const text = button.textContent
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('[data-testid="trigger"]')).toBe(button)
      expect(button.textContent).toBe(text)
      expectNamedByLabelAndText(button, valueText('2026-11-08', '2026-11-14', 46))
    })
  })
})
