import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DateTimeField } from '@base-ui/react/date-time-field'
import { createRenderer, pasteText } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of DateTimeField (`docs/design/log/date-field-research.md` section 7): a
 * date and a time in one field. The date and time segments are tested in DateField's and
 * TimeField's files; this file covers what combining them adds. Every test pins `locale`.
 */

function DateTime(props: { rootProps?: Record<string, any> }) {
  const { rootProps = {} } = props
  return (
    <DateTimeField.Root aria-label="Departure" locale="en-US" today="2026-11-07" {...rootProps}>
      <DateTimeField.Input />
    </DateTimeField.Root>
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

describe('<DateTimeField />', () => {
  const { render } = createRenderer()

  it('renders the date and the time segments in the locale order', async () => {
    await render(<DateTime rootProps={{ defaultValue: '2026-11-07T14:30' }} />)
    expect(editable()).toEqual(['month', 'day', 'year', 'hour', 'minute', 'dayPeriod'])
    expect(texts()).toEqual([
      '11',
      '/',
      '7',
      '/',
      '2026',
      ', ',
      '2',
      ':',
      '30',
      enUSPeriodSeparator,
      'PM',
    ])
  })

  it.each([
    { locale: 'de-DE', order: ['day', 'month', 'year', 'hour', 'minute'] },
    { locale: 'ja-JP', order: ['year', 'month', 'day', 'hour', 'minute'] },
    { locale: 'ar-EG', order: ['day', 'month', 'year', 'hour', 'minute', 'dayPeriod'] },
  ])('orders the segments for $locale', async ({ locale, order }) => {
    await render(<DateTime rootProps={{ locale }} />)
    expect(editable()).toEqual(order)
  })

  it('types a whole date and time and reports it once', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(<DateTime rootProps={{ onValueChange }} />)
    await focus('month')
    await user.keyboard('110720260230')
    expect(seg('dayPeriod')).toHaveFocus()
    expect(onValueChange).not.toHaveBeenCalled()
    await user.keyboard('p')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07T14:30')
  })

  it('names the group with the label and the full date and time', async () => {
    await render(<DateTime rootProps={{ defaultValue: '2026-11-07T14:30' }} />)
    expect(screen.getByRole('group')).toHaveAccessibleName(
      'Departure Saturday, November 7, 2026 at 2:30 PM',
    )
  })

  it('reports the seconds with granularity="second"', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <DateTime
        rootProps={{
          granularity: 'second',
          hourCycle: 24,
          defaultValue: '2026-11-07T14:30:15',
          onValueChange,
        }}
      />,
    )
    expect(editable()).toEqual(['month', 'day', 'year', 'hour', 'minute', 'second'])
    await focus('second')
    await user.keyboard('{ArrowUp}')
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07T14:30:16')
  })

  it('hides the seconds by default and drops them from the value', async () => {
    await render(<DateTime rootProps={{ defaultValue: '2026-11-07T14:30:15', name: 'at' }} />)
    expect(editable()).not.toContain('second')
    expect(hidden()).toHaveValue('2026-11-07T14:30')
  })

  it('clamps the day when the month changes and keeps the time', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <DateTime rootProps={{ defaultValue: '2026-01-31T09:00', onValueChange }} />,
    )
    await focus('month')
    await user.keyboard('2')
    expect(seg('day')).toHaveValue('28')
    expect(onValueChange.mock.calls[0][0]).toBe('2026-02-28T09:00')
  })

  it.each(['2026-11-07T14:30', '2026-11-07 14:30', '11/07/2026, 2:30 PM'])(
    'pastes %s',
    async (text) => {
      const onValueChange = vi.fn()
      await render(<DateTime rootProps={{ onValueChange }} />)
      await focus('day')
      await pasteText(seg('day'), text)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07T14:30')
      expect(onValueChange.mock.calls[0][1].reason).toBe('paste')
    },
  )

  it('replaces a filled date and time typed with its separators', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <DateTime rootProps={{ hourCycle: 24, defaultValue: '2020-01-05T09:10', onValueChange }} />,
    )
    await focus('month')
    await user.keyboard('12/25/2027, 14:30')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe('2027-12-25T14:30')
  })

  it('ignores a paste of a date alone', async () => {
    const onValueChange = vi.fn()
    await render(<DateTime rootProps={{ onValueChange }} />)
    await focus('day')
    await pasteText(seg('day'), '2026-11-07')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(seg('month')).toHaveValue('')
  })

  it('accepts the HTML space separator as a value', async () => {
    await render(<DateTime rootProps={{ defaultValue: '2026-11-07 14:30', name: 'at' }} />)
    expect(hidden()).toHaveValue('2026-11-07T14:30')
  })

  it('renders a hidden datetime-local input and submits the canonical value', async () => {
    await render(
      <form data-testid="form">
        <DateTime
          rootProps={{
            name: 'at',
            defaultValue: '2026-11-07T14:30',
            min: '2026-01-01T00:00',
            max: '2026-12-31T23:59',
          }}
        />
      </form>,
    )
    expect(hidden()).toHaveAttribute('type', 'datetime-local')
    expect(hidden()).toHaveAttribute('min', '2026-01-01T00:00')
    expect(hidden()).toHaveAttribute('max', '2026-12-31T23:59')
    const form = screen.getByTestId('form') as HTMLFormElement
    expect(Array.from(new FormData(form).entries())).toEqual([['at', '2026-11-07T14:30']])
  })

  it('marks a value after max invalid by its time on the same day', async () => {
    await render(
      <DateTime rootProps={{ defaultValue: '2026-11-07T14:30', max: '2026-11-07T14:00' }} />,
    )
    expect(seg('minute')).toHaveAttribute('aria-invalid', 'true')
  })

  it('marks an unavailable date invalid', async () => {
    await render(
      <DateTime
        rootProps={{
          defaultValue: '2026-11-07T14:30',
          isDateUnavailable: (date: string) => date === '2026-11-07',
        }}
      />,
    )
    expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
  })

  it('warns in development when min is after max', async () => {
    await expect(async () => {
      await render(<DateTime rootProps={{ min: '2026-11-07T10:00', max: '2026-11-07T09:00' }} />)
    }).toWarnDev('DateTimeField: `min` (2026-11-07T10:00) is after `max` (2026-11-07T09:00)')
  })

  it('reports null with reason clear when the time loses a segment', async () => {
    const onValueChange = vi.fn()
    const { user } = await render(
      <DateTime rootProps={{ defaultValue: '2026-11-07T14:30', onValueChange }} />,
    )
    await focus('minute')
    await user.keyboard('{Delete}')
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
  })
})
