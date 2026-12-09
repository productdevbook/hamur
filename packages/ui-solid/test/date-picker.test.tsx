import { createSignal, flush, For } from 'solid-js'
import { render } from '@solidjs/testing-library'
import type { DateString } from '@hamur/ui-core'
import { Calendar } from '../src/calendar'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { Field } from '../src/field'

// The adapter's own surface: the composition of DateField, Calendar and Popover, the context
// joined with the Popover store, a consumer's `onKeyDown` before Alt+Down, and the range's two
// inputs. The behavior is the neutral suites' (`behavior-tests/src/date-picker`).

const TODAY = '2026-11-07'

function Days() {
  return (
    <Calendar.Grid>
      {(grid) => (
        <Calendar.GridBody>
          <For each={grid.weeks}>
            {(week) => (
              <Calendar.GridRow>
                <For each={week}>
                  {(day) => (
                    <Calendar.Cell date={day.date}>
                      <Calendar.Day />
                    </Calendar.Cell>
                  )}
                </For>
              </Calendar.GridRow>
            )}
          </For>
        </Calendar.GridBody>
      )}
    </Calendar.Grid>
  )
}

function Popup(props: { parts: typeof DatePicker | typeof DateRangePicker }) {
  const P = props.parts
  return (
    <P.Portal>
      <P.Positioner>
        <P.Popup data-testid="popup">
          <P.Calendar>
            <Days />
          </P.Calendar>
          <P.Close>Close</P.Close>
        </P.Popup>
      </P.Positioner>
    </P.Portal>
  )
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const segment = (type: string, root: ParentNode = document) =>
  root.querySelector(`input[data-type="${type}"]`) as HTMLInputElement
const cell = (date: string) =>
  document.querySelector(
    `[role="gridcell"][data-value="${date}"]:not([aria-hidden])`,
  ) as HTMLElement

/** Waits for Solid's flush and the frame-deferred work (focus, transitions) that follows it. */
async function settle() {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

function key(element: HTMLElement, init: KeyboardEventInit) {
  element.focus()
  flush()
  element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  flush()
}

describe('DatePicker', () => {
  it('sets the value from a day and closes, keeping the control element', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <DatePicker.Root locale="en-US" today={TODAY} modal onValueChange={onValueChange}>
        <DatePicker.Control data-testid="control" aria-label="Birthday">
          <DatePicker.Input />
          <DatePicker.Trigger data-testid="trigger">Open</DatePicker.Trigger>
        </DatePicker.Control>
        <Popup parts={DatePicker} />
      </DatePicker.Root>
    ))
    flush()
    const control = byId('control')
    expect(byId('trigger')).toHaveAttribute('aria-label', 'Choose date')

    byId('trigger')!.click()
    await settle()
    expect(byId('popup')).toHaveAttribute('aria-label', 'Choose date')
    expect(byId('control')).toBe(control)
    expect(control).toHaveAttribute('data-popup-open')

    cell('2026-11-12').click()
    await settle()

    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-12')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(byId('popup')).toBe(null)
    expect(segment('day').value).toBe('12')
    expect(byId('trigger')!.getAttribute('aria-label')).toMatch(/^Change date, /)
  })

  it('runs a consumer onKeyDown before Alt+ArrowDown, which it can prevent', async () => {
    const [prevent, setPrevent] = createSignal(true)
    const onKeyDown = vi.fn((event: KeyboardEvent) => {
      if (prevent()) {
        event.preventDefault()
      }
    })
    render(() => (
      <DatePicker.Root locale="en-US" today={TODAY}>
        <DatePicker.Control aria-label="Birthday" onKeyDown={onKeyDown}>
          <DatePicker.Input />
          <DatePicker.Trigger>Open</DatePicker.Trigger>
        </DatePicker.Control>
        <Popup parts={DatePicker} />
      </DatePicker.Root>
    ))
    flush()

    key(segment('month'), { key: 'ArrowDown', altKey: true })
    await settle()
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(byId('popup')).toBe(null)

    setPrevent(false)
    flush()
    key(segment('month'), { key: 'ArrowDown', altKey: true })
    await settle()
    expect(byId('popup')).not.toBe(null)
  })

  it('follows a controlled value in the field and the trigger name', () => {
    const [value, setValue] = createSignal<DateString | null>('2026-11-07')
    render(() => (
      <DatePicker.Root locale="en-US" today={TODAY} value={value()}>
        <DatePicker.Control aria-label="Birthday">
          <DatePicker.Input />
          <DatePicker.Trigger data-testid="trigger">Open</DatePicker.Trigger>
        </DatePicker.Control>
      </DatePicker.Root>
    ))
    flush()
    expect(segment('day').value).toBe('7')

    setValue('2020-01-02')
    flush()
    expect(segment('year').value).toBe('2020')
    expect(byId('trigger')!.getAttribute('aria-label')).toContain('2020')

    setValue(null)
    flush()
    expect(segment('year').value).toBe('')
    expect(byId('trigger')).toHaveAttribute('aria-label', 'Choose date')
  })

  it('names the control by the Field label and leaves the calendar out of the Field', async () => {
    render(() => (
      <Field.Root name="birthday">
        <Field.Label>Birthday</Field.Label>
        <DatePicker.Root locale="en-US" today={TODAY} defaultOpen>
          <DatePicker.Control data-testid="control">
            <DatePicker.Input />
          </DatePicker.Control>
          <Popup parts={DatePicker} />
        </DatePicker.Root>
      </Field.Root>
    ))
    await settle()
    const label = document.querySelector('label') as HTMLElement
    expect(byId('control')!.getAttribute('aria-labelledby')?.split(' ')[0]).toBe(label.id)
    const calendar = byId('popup')!.querySelector('[aria-label="Choose date"]')
    expect(calendar).not.toBe(null)
    expect(calendar).not.toHaveAttribute('aria-labelledby')
    expect(document.querySelectorAll('input[name="birthday"]')).toHaveLength(1)
  })
})

function Range(props: { onValueChange?: (value: any) => void }) {
  return (
    <DateRangePicker.Root
      locale="en-US"
      today={TODAY}
      name="stay"
      defaultValue={{ start: '2026-11-10', end: '2026-11-14' }}
      onValueChange={props.onValueChange}
    >
      <DateRangePicker.Control data-testid="control" aria-label="Stay">
        <DateRangePicker.Input data-testid="start" type="start" />
        <DateRangePicker.Separator>–</DateRangePicker.Separator>
        <DateRangePicker.Input data-testid="end" type="end" />
        <DateRangePicker.Clear data-testid="clear" />
        <DateRangePicker.Trigger>Open</DateRangePicker.Trigger>
      </DateRangePicker.Control>
      <Popup parts={DateRangePicker} />
    </DateRangePicker.Root>
  )
}

describe('DateRangePicker', () => {
  it('names the inputs and submits the two ends', () => {
    render(() => <Range />)
    flush()
    expect(byId('start')).toHaveAttribute('aria-label', 'Start date')
    expect(byId('end')).toHaveAttribute('aria-label', 'End date')
    expect(document.querySelector('input[name="stay-start"]')).toHaveValue('2026-11-10')
    expect(document.querySelector('input[name="stay-end"]')).toHaveValue('2026-11-14')
  })

  it('reports null when the end is stepped before the start, and marks the end invalid', () => {
    const onValueChange = vi.fn()
    render(() => <Range onValueChange={onValueChange} />)
    flush()
    const end = byId('end')!

    for (let i = 0; i < 5; i += 1) {
      key(segment('day', end), { key: 'ArrowDown' })
    }

    expect(segment('day', end).value).toBe('9')
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(byId('control')).toHaveAttribute('data-invalid')
    expect(segment('day', end)).toHaveAttribute('aria-invalid', 'true')
    expect(segment('day', byId('start')!)).not.toHaveAttribute('aria-invalid', 'true')
  })

  it('clears both inputs with Clear and moves focus to the start', () => {
    const onValueChange = vi.fn()
    render(() => <Range onValueChange={onValueChange} />)
    flush()
    const clear = byId('clear')!
    expect(clear).not.toHaveAttribute('data-empty')

    clear.click()
    flush()

    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(segment('day', byId('start')!).value).toBe('')
    expect(segment('day', byId('end')!).value).toBe('')
    expect(clear).toHaveAttribute('data-empty')
    expect(document.activeElement).toBe(segment('month', byId('start')!))
  })
})
