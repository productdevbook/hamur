import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as MonthPickerModule from '@base-ui/react/month-picker'
import * as MonthCalendarModule from '@base-ui/react/month-calendar'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor, within } from '@mui/internal-test-utils'
import {
  UnitPicker,
  calls,
  cell,
  flushWarnings,
  focusSegment,
  heading,
  monthName,
  openPicker,
  pickerDialog,
  pickerTrigger,
  pickerView,
  seg,
  segmentTexts,
  submitted,
  typeInto,
  viewTrigger,
  warning,
  yearName,
} from '../neutral/calendarUnitSuite'
import type { UnitPickerProps } from '../neutral/calendarUnitSuite'
import { settle, useWarningClock } from '../neutral/timing'

const MonthPicker = (MonthPickerModule as Record<string, any>).MonthPicker
const MonthCalendar = (MonthCalendarModule as Record<string, any>).MonthCalendar
const ported = MonthPicker != null

function Picker(props: Omit<UnitPickerProps, 'ns' | 'calendar' | 'unit' | 'range'>) {
  return <UnitPicker ns={MonthPicker} calendar={MonthCalendar} unit="month" {...props} />
}

function ThisMonth() {
  return (
    <MonthPicker.Preset data-testid="this-month" value={(today: string) => today}>
      This month
    </MonthPicker.Preset>
  )
}
const named = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

describe.skipIf(!ported)('<MonthPicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('names the trigger "Choose month" and tracks the open state', async () => {
      const { user } = await render(<Picker />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose month')
      expect(pickerTrigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(pickerTrigger()).toHaveAttribute('aria-expanded', 'false')

      await openPicker(user)
      expect(pickerTrigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('names the trigger "Change month, <month>" with a value', async () => {
      const { setProps } = await render(<Picker rootProps={{ value: null }} />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose month')

      await setProps({ rootProps: { value: '2026-11' } })
      expect(pickerTrigger()).toHaveAccessibleName(`Change month, ${monthName('en-US', '2026-11')}`)
    })

    it('names the popup dialog "Choose month"', async () => {
      const { user } = await render(<Picker />)
      expect(await openPicker(user)).toHaveAccessibleName('Choose month')
    })

    it('renders the Control as the MonthField group', async () => {
      await render(<Picker />)
      const control = screen.getByRole('group', { name: 'Period' })
      expect(control).toBe(screen.getByTestId('control'))
      expect(within(control).getAllByRole('spinbutton')).toEqual([seg('month'), seg('year')])
    })

    it('renders a hidden input type="month" with the name and value', async () => {
      await render(<Picker rootProps={{ name: 'period', defaultValue: '2026-11' }} />)
      expect(named('period')).toHaveAttribute('type', 'month')
      expect(named('period').value).toBe('2026-11')
    })

    it('fills {date} in a triggerWithValue override', async () => {
      await render(
        <Picker
          rootProps={{ defaultValue: '2026-11', labels: { triggerWithValue: 'Period {date}' } }}
        />,
      )
      expect(pickerTrigger()).toHaveAccessibleName(`Period ${monthName('en-US', '2026-11')}`)
    })
  })

  describe('open and focus', () => {
    it('opens on the value’s year with focus on its month', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '2024-03' }} />)
      await openPicker(user)
      expect(heading()).toBe(yearName('en-US', '2024'))
      await waitFor(() => expect(cell('2024-03')).toHaveFocus())
    })

    it('opens on today’s year with focus on the current month without a value', async () => {
      const { user } = await render(<Picker />)
      await openPicker(user)
      expect(heading()).toBe(yearName('en-US', '2026'))
      await waitFor(() => expect(cell('2026-11')).toHaveFocus())
    })

    it('opens with Alt+ArrowDown on a segment', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await focusSegment('month')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      expect(calls(onOpenChange)).toEqual([[true, 'keyboard']])
      await waitFor(() => expect(cell('2026-11')).toHaveFocus())
    })

    it('closes with Escape and returns focus to the trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await openPicker(user)
      await waitFor(() => expect(cell('2026-11')).toHaveFocus())
      onOpenChange.mockClear()

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
      expect(pickerTrigger()).toHaveFocus()
    })

    it('returns focus to the segment it was opened from', async () => {
      const { user } = await render(<Picker />)
      await focusSegment('year')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      await waitFor(() => expect(cell('2026-11')).toHaveFocus())

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(seg('year')).toHaveFocus()
    })

    it('moves the open page to a typed year', async () => {
      const { user } = await render(<Picker />)
      await openPicker(user)
      expect(heading()).toBe(yearName('en-US', '2026'))

      await user.click(seg('year'))
      await typeInto(seg('year'), '2024')
      await waitFor(() => expect(heading()).toBe(yearName('en-US', '2024')))
    })
  })

  describe('pick', () => {
    it('commits a pressed month with pointer, closes and returns focus to the trigger', async () => {
      const onValueChange = vi.fn()
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange, onOpenChange }} />)
      await openPicker(user)
      onOpenChange.mockClear()

      await user.click(cell('2026-12'))
      expect(calls(onValueChange)).toEqual([['2026-12', 'pointer']])
      expect(calls(onOpenChange)).toEqual([[false, 'item-press']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['12', '2026'])
      expect(pickerTrigger()).toHaveFocus()
    })

    it('stays open after a press with closeOnSelect={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ closeOnSelect: false, onValueChange }} />)
      await openPicker(user)

      await user.click(cell('2026-12'))
      expect(calls(onValueChange)).toEqual([['2026-12', 'pointer']])
      expect(pickerDialog()).toBeVisible()
      expect(cell('2026-12')).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the selected month pressed again, reports nothing and closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker rootProps={{ defaultValue: '2026-10', onValueChange }} />,
      )
      await openPicker(user)
      expect(cell('2026-10')).toHaveAttribute('aria-selected', 'true')

      await user.click(cell('2026-10'))
      expect(onValueChange).not.toHaveBeenCalled()
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['10', '2026'])
    })

    it("commits '2026-11' from a (today) => today Preset with item-press", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Picker presets={<ThisMonth />} rootProps={{ onValueChange }} />,
      )
      await openPicker(user)

      await user.click(screen.getByTestId('this-month'))
      expect(calls(onValueChange)).toEqual([['2026-11', 'item-press']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['11', '2026'])
    })

    it('commits with Enter and reports keyboard', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await openPicker(user)
      await waitFor(() => expect(cell('2026-11')).toHaveFocus())

      await user.keyboard('{ArrowRight}{Enter}')
      expect(calls(onValueChange)).toEqual([['2026-12', 'keyboard']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
    })
  })

  describe('views', () => {
    it('shows the years in the popup and returns to the months after a year press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await openPicker(user)
      expect(pickerView()).toBe('month')

      await user.click(viewTrigger())
      expect(pickerView()).toBe('year')
      expect(screen.getByTestId('year-grid-0')).toBeTruthy()
      await user.click(cell('2029'))
      expect(pickerView()).toBe('month')
      expect(heading()).toBe(yearName('en-US', '2029'))
      expect(pickerDialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('closes with Escape in the year view', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await openPicker(user)
      await user.click(viewTrigger())
      expect(pickerView()).toBe('year')
      onOpenChange.mockClear()

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
    })

    it('shows the month view again on reopening', async () => {
      const { user } = await render(<Picker />)
      await openPicker(user)
      await user.click(viewTrigger())
      expect(pickerView()).toBe('year')
      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))

      await openPicker(user)
      await waitFor(() => expect(pickerView()).toBe('month'))
    })
  })

  describe('forms', () => {
    it('submits the picked month once, under the name', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'period', defaultValue: '2026-10' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(submitted(form)).toEqual([['period', '2026-10']])

      await openPicker(user)
      await user.click(cell('2026-12'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([['period', '2026-12']])
    })

    it('requires a value through the hidden input', async () => {
      await render(<Picker rootProps={{ name: 'period', required: true }} />)
      expect(named('period')).toBeRequired()
      expect(named('period').validity.valueMissing).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'period', defaultValue: '2026-10' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2026-12'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([['period', '2026-12']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['period', '2026-10']])
      expect(segmentTexts()).toEqual(['10', '2026'])
    })

    it('takes the Field name and label and marks the Field filled after a pick', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker field />
        </form>,
      )
      expect(screen.getByRole('group', { name: 'Period' })).toBe(screen.getByTestId('control'))
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-filled')

      await openPicker(user)
      await user.click(cell('2026-12'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['period', '2026-12'],
      ])
      await waitFor(() => expect(screen.getByTestId('field')).toHaveAttribute('data-filled'))
    })
  })

  describe('server', () => {
    it('renders the control, the value and no popup', async () => {
      const { container } = await renderToString(
        <Picker rootProps={{ name: 'period', defaultValue: '2026-11' }} />,
      )
      const inputs = Array.from(container.querySelectorAll<HTMLInputElement>('input[data-type]'))
      expect(inputs.map((element) => (element as HTMLInputElement).value)).toEqual(['11', '2026'])
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      expect(container.querySelector('input[name="period"]')).toHaveAttribute('type', 'month')
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it('warns for a full-date value', async () => {
      await expect(async () => {
        await render(<Picker rootProps={{ defaultValue: '2026-11-07' }} />)
        await flushWarnings()
      }).toWarnDev(warning('MonthPicker', 'value', '2026-11-07'))
      expect(segmentTexts()).toEqual(['', ''])
    })
  })
})
