import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { TimeRangePicker } from '@base-ui/react/time-range-picker'
import { createRenderer } from '#test-utils'
import { screen, waitFor } from '@mui/internal-test-utils'

/**
 * The behavior tests of TimeRangePicker (`docs/design/log/time-picker-research.md`), written once
 * in the neutral form and run on every adapter. What it shares with TimePicker (the List, the
 * Columns, the keyboard) is tested in `time-picker/TimePicker.test.tsx`; this file tests the range.
 */

const NOW = '10:10'

function Picker(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  return (
    <div>
      <TimeRangePicker.Root locale="en-US" now={NOW} {...rootProps}>
        <TimeRangePicker.Control data-testid="control" aria-label="Shift">
          <TimeRangePicker.Input type="start" data-testid="start" />
          <TimeRangePicker.Separator>–</TimeRangePicker.Separator>
          <TimeRangePicker.Input type="end" data-testid="end" />
          <TimeRangePicker.Trigger data-testid="trigger">Open</TimeRangePicker.Trigger>
        </TimeRangePicker.Control>
        <TimeRangePicker.Portal>
          <TimeRangePicker.Positioner>
            <TimeRangePicker.Popup data-testid="popup">
              <TimeRangePicker.List data-testid="list" step={3600} />
            </TimeRangePicker.Popup>
          </TimeRangePicker.Positioner>
        </TimeRangePicker.Portal>
      </TimeRangePicker.Root>
      <button type="button" data-testid="outside">
        outside
      </button>
    </div>
  )
}

function option(value: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`[role="option"][data-value="${value}"]`)
  if (!found) {
    throw new Error(`No option ${value}`)
  }
  return found
}

const trigger = () => screen.getByTestId('trigger')
const dialog = () => screen.queryByRole('dialog')
const values = () =>
  screen.getAllByRole('option').map((element) => element.getAttribute('data-value'))
const texts = (testId: string) =>
  Array.from(screen.getByTestId(testId).querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.value,
  )

describe('<TimeRangePicker />', () => {
  const { render } = createRenderer()

  it('names the trigger "Choose times", and with a range "Change times, <start> to <end>"', async () => {
    const { setProps } = await render(<Picker rootProps={{ value: null }} />)
    expect(trigger()).toHaveAccessibleName('Choose times')
    await setProps({ rootProps: { value: { start: '09:00', end: '17:00' } } })
    expect(trigger()).toHaveAccessibleName('Change times, 9:00 AM to 5:00 PM')
  })

  it('picks the start, then the end from the times after it, and commits the range once', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(<Picker rootProps={{ onValueChange }} />)
    await user.click(trigger())
    await screen.findByRole('dialog')
    expect(values()).toHaveLength(24)
    await user.click(option('09:00'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(dialog()).not.toBe(null)
    await waitFor(() => expect(values()[0]).toBe('10:00'))
    expect(values()).not.toContain('08:00')
    await user.click(option('17:00'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '09:00', end: '17:00' })
    await waitFor(() => expect(dialog()).toBe(null))
    expect(texts('start')).toEqual(['9', '00', 'AM'])
    expect(texts('end')).toEqual(['5', '00', 'PM'])
  })

  it('lists the end times through midnight with overnight', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(<Picker rootProps={{ onValueChange, overnight: true }} />)
    await user.click(trigger())
    await screen.findByRole('dialog')
    await user.click(option('22:00'))
    await waitFor(() => expect(values()[0]).toBe('23:00'))
    expect(values().slice(0, 3)).toEqual(['23:00', '00:00', '01:00'])
    await user.click(option('06:00'))
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: '22:00', end: '06:00' })
  })

  it('submits the two ends under name-start and name-end', async () => {
    await render(
      <Picker rootProps={{ name: 'shift', defaultValue: { start: '09:00', end: '17:00' } }} />,
    )
    expect(document.querySelector('input[name="shift-start"]')).toHaveValue('09:00')
    expect(document.querySelector('input[name="shift-end"]')).toHaveValue('17:00')
  })
})
