import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as MonthRangePickerModule from '@base-ui/react/month-range-picker'
import * as MonthRangeCalendarModule from '@base-ui/react/month-range-calendar'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  UnitPicker,
  calls,
  cell,
  focusSegment,
  heading,
  monthName,
  namedInputs,
  openPicker,
  pickerDialog,
  pickerTrigger,
  seg,
  segmentTexts,
  status,
  submitted,
  typeInto,
  viewTrigger,
  yearName,
} from '../neutral/calendarUnitSuite'
import type { UnitPickerProps } from '../neutral/calendarUnitSuite'
import { settle } from '../neutral/timing'

const MonthRangePicker = (MonthRangePickerModule as Record<string, any>).MonthRangePicker
const MonthRangeCalendar = (MonthRangeCalendarModule as Record<string, any>).MonthRangeCalendar
const ported = MonthRangePicker != null

function Range(props: Omit<UnitPickerProps, 'ns' | 'calendar' | 'unit' | 'range'>) {
  return (
    <UnitPicker range ns={MonthRangePicker} calendar={MonthRangeCalendar} unit="month" {...props} />
  )
}

function lastSixMonths(today: string) {
  const [year, month] = today.split('-').map(Number)
  const start = new Date(Date.UTC(year, month - 6, 1))
  return {
    start: `${start.getUTCFullYear()}-${String(start.getUTCMonth() + 1).padStart(2, '0')}`,
    end: today,
  }
}

function LastSixMonths() {
  return (
    <MonthRangePicker.Preset data-testid="six" value={lastSixMonths}>
      Last 6 months
    </MonthRangePicker.Preset>
  )
}

async function typeMonth(which: 'start' | 'end', month: string, year: string) {
  await focusSegment('month', which)
  await typeInto(seg('month', which), month)
  await typeInto(seg('year', which), year)
}

describe.skipIf(!ported)('<MonthRangePicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('names the two inputs "Start month" and "End month"', async () => {
      await render(<Range />)
      expect(screen.getByRole('group', { name: 'Start month' })).toBe(screen.getByTestId('start'))
      expect(screen.getByRole('group', { name: 'End month' })).toBe(screen.getByTestId('end'))
    })

    it('names the trigger and the popup "Choose months"', async () => {
      const { user } = await render(<Range />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose months')
      expect(await openPicker(user)).toHaveAccessibleName('Choose months')
    })

    it('names the trigger "Change months, <start> to <end>" with a range', async () => {
      const { setProps } = await render(<Range rootProps={{ value: null }} />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose months')

      await setProps({ rootProps: { value: { start: '2026-01', end: '2026-03' } } })
      expect(pickerTrigger()).toHaveAccessibleName(
        `Change months, ${monthName('en-US', '2026-01')} to ${monthName('en-US', '2026-03')}`,
      )
    })

    it('renders hidden inputs name-start and name-end', async () => {
      await render(
        <Range
          rootProps={{ name: 'period', defaultValue: { start: '2026-01', end: '2026-03' } }}
        />,
      )
      const inputs = namedInputs()
      expect(inputs.map((input) => [input.name, input.type, input.value])).toEqual([
        ['period-start', 'month', '2026-01'],
        ['period-end', 'month', '2026-03'],
      ])
    })
  })

  describe('flow', () => {
    it('sets the anchor with the first press and commits and closes with the second', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await openPicker(user)

      await user.click(cell('2026-09'))
      expect(pickerDialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe(`From ${monthName('en-US', '2026-09')}, choose the end month`)

      await user.click(cell('2026-11'))
      expect(calls(onValueChange)).toEqual([[{ start: '2026-09', end: '2026-11' }, 'pointer']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(pickerTrigger()).toHaveFocus()
    })

    it('shows "End month is before start month" for a typed end before the start', async () => {
      const onValueChange = vi.fn()
      await render(<Range field rootProps={{ onValueChange }} />)
      await typeMonth('start', '11', '2026')
      await typeMonth('end', '10', '2026')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('month', 'end')).toHaveAttribute('aria-invalid', 'true')
      await waitFor(() =>
        expect(screen.getByTestId('error')).toHaveTextContent('End month is before start month'),
      )
    })

    it('commits the last six months from a Preset with item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range presets={<LastSixMonths />} rootProps={{ onValueChange }} />,
      )
      await openPicker(user)

      await user.click(screen.getByTestId('six'))
      expect(calls(onValueChange)).toEqual([[{ start: '2026-06', end: '2026-11' }, 'item-press']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts('end')).toEqual(['11', '2026'])
    })

    it('keeps the anchor through the year view', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await openPicker(user)
      await user.click(cell('2026-11'))

      await user.click(viewTrigger())
      await user.click(cell('2027'))
      expect(heading()).toBe(yearName('en-US', '2027'))
      expect(pickerDialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe(`From ${monthName('en-US', '2026-11')}, choose the end month`)

      await user.click(cell('2027-02'))
      expect(calls(onValueChange)).toEqual([[{ start: '2026-11', end: '2027-02' }, 'pointer']])
    })

    it('cancels the anchor with the first Escape and closes with the second', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onOpenChange }} />)
      await openPicker(user)
      await user.click(cell('2026-09'))
      expect(status()).toBe(`From ${monthName('en-US', '2026-09')}, choose the end month`)
      onOpenChange.mockClear()

      await user.keyboard('{Escape}')
      expect(pickerDialog()).toBeVisible()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(status()).toBe('Range selection canceled')

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
    })

    it('moves the open page to a typed start year', async () => {
      const { user } = await render(<Range />)
      await openPicker(user)
      expect(heading()).toBe(yearName('en-US', '2026'))

      await user.click(seg('month', 'start'))
      await typeInto(seg('month', 'start'), '10')
      await typeInto(seg('year', 'start'), '2024')
      await waitFor(() => expect(heading()).toBe(yearName('en-US', '2024')))
    })

    it('reports null for a committed pair that stops being ordered', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range rootProps={{ defaultValue: { start: '2026-10', end: '2026-12' }, onValueChange }} />,
      )
      await focusSegment('month', 'end')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls.map((call: any[]) => call[0])).toEqual([null])
      expect(segmentTexts('start')).toEqual(['10', '2026'])
    })
  })

  describe('forms', () => {
    it('submits name-start and name-end after two presses', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Range rootProps={{ name: 'period' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2026-09'))
      await user.click(cell('2026-11'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([
        ['period-start', '2026-09'],
        ['period-end', '2026-11'],
      ])
    })

    it('requires a range through the validity input', async () => {
      await render(<Range rootProps={{ name: 'period', required: true }} />)
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden]'))
      expect(inputs.some((input) => input.required && input.validity.valueMissing)).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Range
            rootProps={{ name: 'period', defaultValue: { start: '2026-01', end: '2026-03' } }}
          />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2026-09'))
      await user.click(cell('2026-11'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([
        ['period-start', '2026-09'],
        ['period-end', '2026-11'],
      ])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([
        ['period-start', '2026-01'],
        ['period-end', '2026-03'],
      ])
    })
  })

  describe('server', () => {
    it('renders both inputs with the range and no popup', async () => {
      const { container } = await renderToString(
        <Range
          rootProps={{ name: 'period', defaultValue: { start: '2026-10', end: '2026-12' } }}
        />,
      )
      const texts = (which: string) =>
        Array.from(
          container.querySelectorAll<HTMLInputElement>(`[data-testid="${which}"] input[data-type]`),
        ).map((element) => (element as HTMLInputElement).value)
      expect(texts('start')).toEqual(['10', '2026'])
      expect(texts('end')).toEqual(['12', '2026'])
      expect(container.querySelector('[role="dialog"]')).toBe(null)
    })
  })
})
