import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TimeField } from '@base-ui/react/time-field'
import { createRenderer, pasteText } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of TimeField (`docs/design/log/date-field-research.md` section 7). The
 * segment engine and the keyboard are shared with DateField, whose file covers them in depth;
 * this file covers what a time adds: the hour cycle and the day period, `granularity` and `step`,
 * and the range that wraps across midnight. Every test pins `locale`.
 */

function Time(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  return (
    <TimeField.Root aria-label="Start" locale="en-US" {...rootProps}>
      <TimeField.Input />
    </TimeField.Root>
  )
}

function seg(type: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(`[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No segment of type ${type}`)
  }
  return found
}

const editable = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.dataset.type,
  )
const hidden = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
const texts = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-type]')).map((element) =>
    element.tagName === 'INPUT' ? (element as HTMLInputElement).value : element.textContent,
  )

// ICU 72+ separates the en-US day period with U+202F, older ICU with a space.
const enUSPeriodSeparator =
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: 'numeric' })
    .formatToParts(new Date(2026, 0, 1, 14, 30))
    .find((part, index, parts) => parts[index + 1]?.type === 'dayPeriod')?.value ?? ' '

async function focus(type: string) {
  await act(() => seg(type).focus())
  expect(seg(type)).toHaveFocus()
}

describe('<TimeField />', () => {
  const { render } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders hour, minute and day period spinbuttons in en-US', async () => {
      await render(<Time />)
      expect(editable()).toEqual(['hour', 'minute', 'dayPeriod'])
      expect(screen.getAllByRole('spinbutton')).toHaveLength(3)
      expect(seg('hour')).toHaveAttribute('placeholder', 'hh')
      expect(seg('minute')).toHaveAttribute('placeholder', 'mm')
      expect(seg('dayPeriod')).toHaveAttribute('placeholder', '--')
    })

    it('gives the day period inputmode text and the numbers inputmode numeric', async () => {
      await render(<Time />)
      expect(seg('dayPeriod')).toHaveAttribute('inputmode', 'text')
      expect(seg('hour')).toHaveAttribute('inputmode', 'numeric')
      expect(seg('minute')).toHaveAttribute('inputmode', 'numeric')
    })

    it('reads a 12-hour hour with its period, and the period by its name', async () => {
      await render(<Time rootProps={{ defaultValue: '14:30' }} />)
      expect(seg('hour')).toHaveAttribute('aria-valuenow', '2')
      expect(seg('hour')).toHaveAttribute('aria-valuetext', '2 PM')
      expect(seg('hour')).toHaveAttribute('aria-valuemin', '1')
      expect(seg('hour')).toHaveAttribute('aria-valuemax', '12')
      expect(seg('dayPeriod')).toHaveAttribute('aria-valuetext', 'PM')
      expect(seg('minute')).not.toHaveAttribute('aria-valuetext')
    })

    it('reads a 24-hour hour as its number', async () => {
      await render(<Time rootProps={{ defaultValue: '14:30', hourCycle: 24 }} />)
      expect(seg('hour')).toHaveAttribute('aria-valuenow', '14')
      expect(seg('hour')).not.toHaveAttribute('aria-valuetext')
      expect(seg('hour')).toHaveAttribute('aria-valuemin', '0')
      expect(seg('hour')).toHaveAttribute('aria-valuemax', '23')
    })

    it('names the group with the label and the time', async () => {
      await render(<Time rootProps={{ defaultValue: '14:30' }} />)
      expect(screen.getByRole('group')).toHaveAccessibleName('Start 2:30 PM')
    })
  })

  describe('hour cycle', () => {
    it('typing hour 3 then p gives 15:xx', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('3')
      expect(seg('minute')).toHaveFocus()
      await user.keyboard('45')
      expect(seg('dayPeriod')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('p')
      expect(seg('dayPeriod')).toHaveValue('PM')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('15:45')
    })

    it('typing a in the day period gives the morning', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('945a')
      expect(seg('dayPeriod')).toHaveValue('AM')
      expect(onValueChange.mock.calls[0][0]).toBe('09:45')
    })

    it('ignores other letters and digits in the day period', async () => {
      const { user } = await render(<Time />)
      await focus('dayPeriod')
      await user.keyboard('x5')
      expect(seg('dayPeriod')).toHaveValue('')
    })

    it('12 AM is hour 0', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('1230a')
      expect(onValueChange.mock.calls[0][0]).toBe('00:30')
    })

    it('12 PM is hour 12', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('1230p')
      expect(onValueChange.mock.calls[0][0]).toBe('12:30')
    })

    it('shows the value 00:30 as 12:30 AM', async () => {
      await render(<Time rootProps={{ defaultValue: '00:30' }} />)
      expect(texts()).toEqual(['12', ':', '30', enUSPeriodSeparator, 'AM'])
    })

    it('the hour 1 waits in a 12-hour cycle and 2 advances', async () => {
      const { user } = await render(<Time />)
      await focus('hour')
      await user.keyboard('1')
      expect(seg('hour')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      await focus('hour')
      await user.keyboard('2')
      expect(seg('minute')).toHaveFocus()
    })

    it('the hour 2 waits in a 24-hour cycle and 3 advances', async () => {
      const { user } = await render(<Time rootProps={{ hourCycle: 24 }} />)
      await focus('hour')
      await user.keyboard('2')
      expect(seg('hour')).toHaveFocus()
      await user.keyboard('3')
      expect(seg('hour')).toHaveValue('23')
      expect(seg('minute')).toHaveFocus()
    })

    it('a 24-hour locale (de-DE) has no day period', async () => {
      await render(<Time rootProps={{ locale: 'de-DE', defaultValue: '14:30' }} />)
      expect(editable()).toEqual(['hour', 'minute'])
      expect(texts()).toEqual(['14', ':', '30'])
    })

    it('hourCycle={12} on de-DE adds a day period', async () => {
      await render(<Time rootProps={{ locale: 'de-DE', hourCycle: 12, defaultValue: '14:30' }} />)
      expect(editable()).toEqual(['hour', 'minute', 'dayPeriod'])
      expect(seg('hour')).toHaveValue('2')
    })

    it('hourCycle={24} on en-US drops the day period', async () => {
      await render(<Time rootProps={{ hourCycle: 24, defaultValue: '14:30' }} />)
      expect(editable()).toEqual(['hour', 'minute'])
    })

    it('ArrowUp on the day period toggles it and keeps the minute', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ defaultValue: '09:15', onValueChange }} />)
      await focus('dayPeriod')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('21:15')
    })

    it('ArrowUp on the hour wraps from 12 to 1 without carrying into the day period', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ defaultValue: '11:00', onValueChange }} />)
      await focus('hour')
      await user.keyboard('{ArrowUp}')
      expect(seg('hour')).toHaveValue('12')
      expect(onValueChange.mock.calls[0][0]).toBe('00:00')
      await user.keyboard('{ArrowUp}')
      expect(seg('hour')).toHaveValue('1')
      expect(onValueChange.mock.calls[1][0]).toBe('01:00')
      expect(seg('dayPeriod')).toHaveValue('AM')
    })

    it('an empty hour starts from midnight on ArrowUp', async () => {
      const { user } = await render(<Time rootProps={{ hourCycle: 24 }} />)
      await focus('hour')
      await user.keyboard('{ArrowUp}')
      expect(seg('hour')).toHaveValue('00')
    })

    it('an empty hour starts from placeholderValue', async () => {
      const { user } = await render(<Time rootProps={{ placeholderValue: '08:20' }} />)
      await focus('minute')
      await user.keyboard('{ArrowDown}')
      expect(seg('minute')).toHaveValue('20')
    })

    it('minute 6 to 9 advances at once', async () => {
      const { user } = await render(<Time />)
      await focus('minute')
      await user.keyboard('5')
      expect(seg('minute')).toHaveFocus()
      await user.keyboard('{Delete}6')
      expect(seg('dayPeriod')).toHaveFocus()
      expect(seg('minute')).toHaveValue('06')
    })

    it('PageUp moves the hour by 6 and the minute by 15', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Time rootProps={{ defaultValue: '10:50', hourCycle: 24, onValueChange }} />,
      )
      await focus('hour')
      await user.keyboard('{PageUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('16:50')
      await focus('minute')
      await user.keyboard('{PageUp}')
      expect(onValueChange.mock.calls[1][0]).toBe('16:05')
    })

    it.each([
      { forceLeadingZeros: true, text: ['09', ':', '05', enUSPeriodSeparator, 'AM'] },
      { forceLeadingZeros: false, text: ['9', ':', '05', enUSPeriodSeparator, 'AM'] },
    ])(
      'forceLeadingZeros=$forceLeadingZeros changes the hour text, not the value',
      async ({ forceLeadingZeros, text }) => {
        await render(
          <Time rootProps={{ defaultValue: '09:05', forceLeadingZeros, name: 'start' }} />,
        )
        expect(texts()).toEqual(text)
        expect(hidden()).toHaveValue('09:05')
      },
    )
  })

  describe('granularity and step', () => {
    it('hides the seconds by default', async () => {
      const onValueChange = vi.fn()
      await render(<Time rootProps={{ defaultValue: '14:30:15', onValueChange, name: 'start' }} />)
      expect(editable()).toEqual(['hour', 'minute', 'dayPeriod'])
      expect(hidden()).toHaveValue('14:30')
      expect(hidden()).not.toHaveAttribute('step')
    })

    it('shows the seconds with granularity="second" and reports them', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Time rootProps={{ granularity: 'second', hourCycle: 24, onValueChange, name: 'start' }} />,
      )
      expect(editable()).toEqual(['hour', 'minute', 'second'])
      expect(hidden()).toHaveAttribute('step', '1')
      await focus('hour')
      await user.keyboard('143015')
      expect(onValueChange.mock.calls[0][0]).toBe('14:30:15')
    })

    it('shows the seconds with step={30}', async () => {
      await render(<Time rootProps={{ step: 30, name: 'start', defaultValue: '14:30:15' }} />)
      expect(editable()).toEqual(['hour', 'minute', 'second', 'dayPeriod'])
      expect(hidden()).toHaveAttribute('step', '30')
      expect(hidden()).toHaveValue('14:30:15')
    })

    it('shows the milliseconds with granularity="millisecond"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Time rootProps={{ granularity: 'millisecond', hourCycle: 24, onValueChange }} />,
      )
      expect(editable()).toEqual(['hour', 'minute', 'second', 'millisecond'])
      await focus('hour')
      await user.keyboard('143015250')
      expect(onValueChange.mock.calls[0][0]).toBe('14:30:15.250')
    })

    it('shows only the hour with granularity="hour"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Time rootProps={{ granularity: 'hour', hourCycle: 24, onValueChange, name: 'start' }} />,
      )
      expect(editable()).toEqual(['hour'])
      await focus('hour')
      await user.keyboard('14')
      expect(onValueChange.mock.calls[0][0]).toBe('14:00')
      expect(hidden()).toHaveAttribute('step', '3600')
    })

    it('moves the minute by 15 with step={900}', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Time rootProps={{ step: 900, defaultValue: '10:00', onValueChange, name: 'start' }} />,
      )
      expect(hidden()).toHaveAttribute('step', '900')
      await focus('minute')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('10:15')
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(onValueChange.mock.calls[2][0]).toBe('10:45')
    })

    it('moves the minute by 1 without a step', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Time rootProps={{ defaultValue: '10:00', onValueChange }} />)
      await focus('minute')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('10:01')
    })

    it('accepts every HTML time form as a value and shows one canonical form', async () => {
      const { setProps } = await render(
        <TimeField.Root aria-label="Start" locale="en-US" value="14:30:00.000" name="start">
          <TimeField.Input />
        </TimeField.Root>,
      )
      expect(hidden()).toHaveValue('14:30')
      await setProps({ value: '09:05:59' })
      expect(texts()).toEqual(['9', ':', '05', enUSPeriodSeparator, 'AM'])
    })
  })

  describe('min and max', () => {
    it('marks a time before min invalid', async () => {
      await render(<Time rootProps={{ min: '09:00', defaultValue: '08:30', name: 'start' }} />)
      expect(seg('hour')).toHaveAttribute('aria-invalid', 'true')
      expect(hidden().validity.rangeUnderflow).toBe(true)
    })

    it.each([
      { value: '23:00', invalid: false },
      { value: '02:00', invalid: false },
      { value: '22:00', invalid: false },
      { value: '06:00', invalid: false },
      { value: '12:00', invalid: true },
    ])(
      'wraps across midnight with min 22:00 and max 06:00: $value invalid is $invalid',
      async ({ value, invalid }) => {
        await render(
          <Time rootProps={{ min: '22:00', max: '06:00', defaultValue: value, name: 'start' }} />,
        )
        if (invalid) {
          expect(seg('hour')).toHaveAttribute('aria-invalid', 'true')
          expect(hidden().validity.valid).toBe(false)
        } else {
          expect(seg('hour')).not.toHaveAttribute('aria-invalid')
          expect(hidden().validity.valid).toBe(true)
        }
      },
    )

    it('does not warn for min after max', async () => {
      await expect(async () => {
        await render(<Time rootProps={{ min: '22:00', max: '06:00' }} />)
      }).not.toWarnDev()
    })

    it('compares by the parsed value: 14:30 equals 14:30:00.000', async () => {
      await render(<Time rootProps={{ min: '14:30:00.000', defaultValue: '14:30' }} />)
      expect(seg('hour')).not.toHaveAttribute('aria-invalid')
    })
  })

  describe('locales', () => {
    it.each([
      { locale: 'en-US', text: ['2', ':', '05', enUSPeriodSeparator, 'PM'] },
      { locale: 'de-DE', text: ['14', ':', '05'] },
      { locale: 'ja-JP', text: ['14', ':', '05'] },
      { locale: 'ar-EG', text: ['٢', ':', '٠٥', ' ', 'م'] },
    ])('shows 14:05 in $locale', async ({ locale, text }) => {
      await render(<Time rootProps={{ locale, defaultValue: '14:05' }} />)
      expect(texts()).toEqual(text)
    })

    it('shows the ja-JP day periods with hourCycle={12}', async () => {
      await render(<Time rootProps={{ locale: 'ja-JP', hourCycle: 12, defaultValue: '09:05' }} />)
      expect(seg('dayPeriod')).toHaveValue('午前')
    })
  })

  describe('paste', () => {
    it.each(['14:30', '2:30 PM', '14:30:00'])('fills the segments from %s', async (text) => {
      const onValueChange = vi.fn()
      await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await pasteText(seg('hour'), text)
      expect(texts()).toEqual(['2', ':', '30', enUSPeriodSeparator, 'PM'])
      expect(onValueChange.mock.calls[0][0]).toBe('14:30')
      expect(onValueChange.mock.calls[0][1].reason).toBe('paste')
    })

    it('ignores a time it cannot read', async () => {
      const onValueChange = vi.fn()
      await render(<Time rootProps={{ onValueChange }} />)
      await focus('hour')
      await pasteText(seg('hour'), '25:99 XM')
      expect(texts()).toEqual(['', ':', '', enUSPeriodSeparator, ''])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('form', () => {
    it('renders a hidden native time input', async () => {
      await render(
        <Time rootProps={{ name: 'start', min: '09:00', max: '17:00', required: true }} />,
      )
      expect(hidden()).toHaveAttribute('type', 'time')
      expect(hidden()).toHaveAttribute('name', 'start')
      expect(hidden()).toHaveAttribute('min', '09:00')
      expect(hidden()).toHaveAttribute('max', '17:00')
      expect(hidden()).toBeRequired()
    })

    it('submits the canonical time', async () => {
      await render(
        <form data-testid="form">
          <Time rootProps={{ name: 'start', defaultValue: '14:30:00' }} />
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(Array.from(new FormData(form).entries())).toEqual([['start', '14:30']])
    })

    it('fires no change for Enter', async () => {
      const onValueChange = vi.fn()
      await render(<Time rootProps={{ defaultValue: '14:30', onValueChange }} />)
      await focus('hour')
      expect(await fireEvent.keyDown(seg('hour'), { key: 'Enter' })).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })
})
