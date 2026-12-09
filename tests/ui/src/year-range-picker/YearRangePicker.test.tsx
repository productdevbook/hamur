import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as YearRangePickerModule from '@base-ui/react/year-range-picker'
import * as YearRangeCalendarModule from '@base-ui/react/year-range-calendar'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'
import {
  UnitPicker,
  calls,
  cell,
  focusSegment,
  heading,
  namedInputs,
  nextButton,
  openPicker,
  pickerDialog,
  pickerTrigger,
  seg,
  segmentTexts,
  status,
  submitted,
  typeInto,
  yearName,
  yearPageName,
  spaced,
} from '../neutral/calendarUnitSuite'
import type { UnitPickerProps } from '../neutral/calendarUnitSuite'
import { settle } from '../neutral/timing'

const YearRangePicker = (YearRangePickerModule as Record<string, any>).YearRangePicker
const YearRangeCalendar = (YearRangeCalendarModule as Record<string, any>).YearRangeCalendar
const ported = YearRangePicker != null

function Range(props: Omit<UnitPickerProps, 'ns' | 'calendar' | 'unit' | 'range'>) {
  return (
    <UnitPicker range ns={YearRangePicker} calendar={YearRangeCalendar} unit="year" {...props} />
  )
}

function LastFiveYears() {
  return (
    <YearRangePicker.Preset
      data-testid="five"
      value={(today: string) => ({ start: String(Number(today) - 4), end: today })}
    >
      Last 5 years
    </YearRangePicker.Preset>
  )
}

async function typeYear(which: 'start' | 'end', year: string) {
  await focusSegment('year', which)
  await typeInto(seg('year', which), year)
}

describe.skipIf(!ported)('<YearRangePicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('names the two inputs "Start year" and "End year"', async () => {
      await render(<Range />)
      expect(screen.getByRole('group', { name: 'Start year' })).toBe(screen.getByTestId('start'))
      expect(screen.getByRole('group', { name: 'End year' })).toBe(screen.getByTestId('end'))
    })

    it('names the trigger and the popup "Choose years"', async () => {
      const { user } = await render(<Range />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose years')
      expect(await openPicker(user)).toHaveAccessibleName('Choose years')
    })

    it('names the trigger "Change years, <start> to <end>" with a range', async () => {
      const { setProps } = await render(<Range rootProps={{ value: null }} />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose years')

      await setProps({ rootProps: { value: { start: '2020', end: '2024' } } })
      expect(pickerTrigger()).toHaveAccessibleName(
        `Change years, ${yearName('en-US', '2020')} to ${yearName('en-US', '2024')}`,
      )
    })

    it('renders hidden number inputs name-start and name-end', async () => {
      await render(
        <Range rootProps={{ name: 'service', defaultValue: { start: '2020', end: '2024' } }} />,
      )
      const inputs = namedInputs()
      expect(inputs.map((input) => [input.name, input.type, input.value])).toEqual([
        ['service-start', 'number', '2020'],
        ['service-end', 'number', '2024'],
      ])
    })
  })

  describe('flow', () => {
    it('sets the anchor with the first press and commits and closes with the second', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await openPicker(user)

      await user.click(cell('2024'))
      expect(pickerDialog()).toBeVisible()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(status()).toBe(`From ${yearName('en-US', '2024')}, choose the end year`)

      await user.click(cell('2028'))
      expect(calls(onValueChange)).toEqual([[{ start: '2024', end: '2028' }, 'pointer']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(pickerTrigger()).toHaveFocus()
    })

    it('shows "End year is before start year" for a typed end before the start', async () => {
      const onValueChange = vi.fn()
      await render(<Range field rootProps={{ onValueChange }} />)
      await typeYear('start', '2026')
      await typeYear('end', '2024')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('year', 'end')).toHaveAttribute('aria-invalid', 'true')
      await waitFor(() =>
        expect(screen.getByTestId('error')).toHaveTextContent('End year is before start year'),
      )
    })

    it('commits the last five years from a Preset with item-press', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range presets={<LastFiveYears />} rootProps={{ onValueChange }} />,
      )
      await openPicker(user)

      await user.click(screen.getByTestId('five'))
      expect(calls(onValueChange)).toEqual([[{ start: '2022', end: '2026' }, 'item-press']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts('start')).toEqual(['2022'])
    })

    it('keeps the anchor across pages', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onValueChange }} />)
      await openPicker(user)
      await user.click(cell('2029'))

      await user.click(nextButton())
      expect(heading()).toBe(spaced(yearPageName('en-US', '2032', '2043')))
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(cell('2035'))
      expect(calls(onValueChange)).toEqual([[{ start: '2029', end: '2035' }, 'pointer']])
    })

    it('cancels the anchor with the first Escape and closes with the second', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Range rootProps={{ onOpenChange }} />)
      await openPicker(user)
      await user.click(cell('2024'))
      expect(status()).toBe(`From ${yearName('en-US', '2024')}, choose the end year`)
      onOpenChange.mockClear()

      await user.keyboard('{Escape}')
      expect(pickerDialog()).toBeVisible()
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(status()).toBe('Range selection canceled')

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
    })

    it('reports null with reason clear once Backspace empties the end year of a committed pair', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Range rootProps={{ defaultValue: { start: '2020', end: '2024' }, onValueChange }} />,
      )
      await focusSegment('year', 'end')
      await user.keyboard('{Backspace}{Backspace}{Backspace}')
      expect(calls(onValueChange)).toEqual([])
      await user.keyboard('{Backspace}')
      expect(calls(onValueChange)).toEqual([[null, 'clear']])
      expect(segmentTexts('start')).toEqual(['2020'])
    })
  })

  describe('forms', () => {
    it('submits name-start and name-end after two presses', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Range rootProps={{ name: 'service' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2024'))
      await user.click(cell('2028'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([
        ['service-start', '2024'],
        ['service-end', '2028'],
      ])
    })

    it('requires a range through the validity input', async () => {
      await render(<Range rootProps={{ name: 'service', required: true }} />)
      const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[aria-hidden]'))
      expect(inputs.some((input) => input.required && input.validity.valueMissing)).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Range rootProps={{ name: 'service', defaultValue: { start: '2020', end: '2022' } }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2024'))
      await user.click(cell('2028'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([
        ['service-start', '2024'],
        ['service-end', '2028'],
      ])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([
        ['service-start', '2020'],
        ['service-end', '2022'],
      ])
    })
  })

  describe('server', () => {
    it('renders both inputs with the range and no popup', async () => {
      const { container } = await renderToString(
        <Range rootProps={{ name: 'service', defaultValue: { start: '2020', end: '2024' } }} />,
      )
      const text = (which: string) =>
        container.querySelector<HTMLInputElement>(
          `[data-testid="${which}"] input[data-type="year"]`,
        )!.value
      expect(text('start')).toBe('2020')
      expect(text('end')).toBe('2024')
      expect(container.querySelector('[role="dialog"]')).toBe(null)
    })
  })
})
