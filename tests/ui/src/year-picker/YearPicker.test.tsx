import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import * as YearPickerModule from '@base-ui/react/year-picker'
import * as YearCalendarModule from '@base-ui/react/year-calendar'
import { createRenderer, isJSDOM } from '#test-utils'
import { screen, waitFor, within } from '@mui/internal-test-utils'
import {
  UnitPicker,
  calls,
  cell,
  flushWarnings,
  focusSegment,
  heading,
  openPicker,
  pickerDialog,
  pickerTrigger,
  seg,
  segmentTexts,
  submitted,
  warning,
  yearName,
  yearPageName,
  spaced,
} from '../neutral/calendarUnitSuite'
import type { UnitPickerProps } from '../neutral/calendarUnitSuite'
import { settle, useWarningClock } from '../neutral/timing'

const YearPicker = (YearPickerModule as Record<string, any>).YearPicker
const YearCalendar = (YearCalendarModule as Record<string, any>).YearCalendar
const ported = YearPicker != null

function Picker(props: Omit<UnitPickerProps, 'ns' | 'calendar' | 'unit' | 'range'>) {
  return <UnitPicker ns={YearPicker} calendar={YearCalendar} unit="year" {...props} />
}

function ThisYear() {
  return (
    <YearPicker.Preset data-testid="this-year" value={(today: string) => today}>
      This year
    </YearPicker.Preset>
  )
}

const page = (first: string, last: string) => yearPageName('en-US', first, last)
const named = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!

describe.skipIf(!ported)('<YearPicker />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it('names the trigger "Choose year" and tracks the open state', async () => {
      const { user } = await render(<Picker />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose year')
      expect(pickerTrigger()).toHaveAttribute('aria-haspopup', 'dialog')
      expect(pickerTrigger()).toHaveAttribute('aria-expanded', 'false')

      await openPicker(user)
      expect(pickerTrigger()).toHaveAttribute('aria-expanded', 'true')
    })

    it('names the trigger "Change year, <year>" with a value', async () => {
      const { setProps } = await render(<Picker rootProps={{ value: null }} />)
      expect(pickerTrigger()).toHaveAccessibleName('Choose year')

      await setProps({ rootProps: { value: '2026' } })
      expect(pickerTrigger()).toHaveAccessibleName(`Change year, ${yearName('en-US', '2026')}`)
    })

    it('names the popup dialog "Choose year"', async () => {
      const { user } = await render(<Picker />)
      expect(await openPicker(user)).toHaveAccessibleName('Choose year')
    })

    it('renders the Control as the YearField group', async () => {
      await render(<Picker />)
      const control = screen.getByRole('group', { name: 'Period' })
      expect(control).toBe(screen.getByTestId('control'))
      expect(within(control).getAllByRole('spinbutton')).toEqual([seg('year')])
    })

    it('renders a hidden input type="number" with step="1", the name and the value', async () => {
      await render(<Picker rootProps={{ name: 'graduation', defaultValue: '2026' }} />)
      expect(named('graduation')).toHaveAttribute('type', 'number')
      expect(named('graduation')).toHaveAttribute('step', '1')
      expect(named('graduation').value).toBe('2026')
    })
  })

  describe('open and focus', () => {
    it('opens on the value’s page with focus on its year', async () => {
      const { user } = await render(<Picker rootProps={{ defaultValue: '2013' }} />)
      await openPicker(user)
      expect(heading()).toBe(spaced(page('2010', '2021')))
      await waitFor(() => expect(cell('2013')).toHaveFocus())
    })

    it('opens on today’s page with focus on the current year without a value', async () => {
      const { user } = await render(<Picker />)
      await openPicker(user)
      expect(heading()).toBe(spaced(page('2020', '2031')))
      await waitFor(() => expect(cell('2026')).toHaveFocus())
    })

    it('opens on a page that ends at max', async () => {
      const { user } = await render(<Picker rootProps={{ max: '2026' }} />)
      await openPicker(user)
      expect(heading()).toBe(spaced(page('2015', '2026')))
      await waitFor(() => expect(cell('2026')).toHaveFocus())
    })

    it('opens with Alt+ArrowDown on the segment', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await focusSegment('year')
      await user.keyboard('{Alt>}{ArrowDown}{/Alt}')
      expect(await screen.findByRole('dialog')).toBeVisible()
      expect(calls(onOpenChange)).toEqual([[true, 'keyboard']])
      await waitFor(() => expect(cell('2026')).toHaveFocus())
    })

    it('closes with Escape and returns focus to the trigger', async () => {
      const onOpenChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onOpenChange }} />)
      await openPicker(user)
      await waitFor(() => expect(cell('2026')).toHaveFocus())
      onOpenChange.mockClear()

      await user.keyboard('{Escape}')
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(calls(onOpenChange)).toEqual([[false, 'escape-key']])
      expect(pickerTrigger()).toHaveFocus()
    })
  })

  describe('pick', () => {
    it('commits a pressed year with pointer, closes and returns focus to the trigger', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ onValueChange }} />)
      await openPicker(user)

      await user.click(cell('2029'))
      expect(calls(onValueChange)).toEqual([['2029', 'pointer']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['2029'])
      expect(pickerTrigger()).toHaveFocus()
    })

    it('stays open after a press with closeOnSelect={false}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ closeOnSelect: false, onValueChange }} />)
      await openPicker(user)

      await user.click(cell('2029'))
      expect(calls(onValueChange)).toEqual([['2029', 'pointer']])
      expect(pickerDialog()).toBeVisible()
      expect(cell('2029')).toHaveAttribute('aria-selected', 'true')
    })

    it('keeps the selected year pressed again, reports nothing and closes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker rootProps={{ defaultValue: '2024', onValueChange }} />)
      await openPicker(user)
      expect(cell('2024')).toHaveAttribute('aria-selected', 'true')

      await user.click(cell('2024'))
      expect(onValueChange).not.toHaveBeenCalled()
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['2024'])
    })

    it("commits '2026' from a (today) => today Preset with item-press", async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Picker presets={<ThisYear />} rootProps={{ onValueChange }} />)
      await openPicker(user)

      await user.click(screen.getByTestId('this-year'))
      expect(calls(onValueChange)).toEqual([['2026', 'item-press']])
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(segmentTexts()).toEqual(['2026'])
    })
  })

  describe('forms', () => {
    it('submits the picked year once, under the name', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'graduation', defaultValue: '2024' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(submitted(form)).toEqual([['graduation', '2024']])

      await openPicker(user)
      await user.click(cell('2029'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([['graduation', '2029']])
    })

    it('requires a value through the hidden input', async () => {
      await render(<Picker rootProps={{ name: 'graduation', required: true }} />)
      expect(named('graduation')).toBeRequired()
      expect(named('graduation').validity.valueMissing).toBe(true)
    })

    it('returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Picker rootProps={{ name: 'graduation', defaultValue: '2024' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await openPicker(user)
      await user.click(cell('2029'))
      await waitFor(() => expect(pickerDialog()).toBe(null))
      expect(submitted(form)).toEqual([['graduation', '2029']])

      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(submitted(form)).toEqual([['graduation', '2024']])
      expect(segmentTexts()).toEqual(['2024'])
    })
  })

  describe('server', () => {
    it('renders the control, the value and no popup', async () => {
      const { container } = await renderToString(
        <Picker rootProps={{ name: 'graduation', defaultValue: '2026' }} />,
      )
      const segment = container.querySelector<HTMLInputElement>('input[data-type="year"]')!
      expect(segment.value).toBe('2026')
      expect(container.querySelector('[role="dialog"]')).toBe(null)
      expect(container.querySelector('input[name="graduation"]')).toHaveAttribute('type', 'number')
    })
  })

  describe.skipIf(!isJSDOM)('warnings', () => {
    useWarningClock()

    it("warns for '26' and reads it as empty", async () => {
      await expect(async () => {
        await render(<Picker rootProps={{ defaultValue: '26' }} />)
        await flushWarnings()
      }).toWarnDev(warning('YearPicker', 'value', '26'))
      expect(segmentTexts()).toEqual([''])
    })
  })
})
