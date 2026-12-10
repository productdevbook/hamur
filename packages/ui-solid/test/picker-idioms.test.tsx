import { createSignal, flush, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Errored } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import type { DateString } from '@hamur/ui-core'
import { DatePicker } from '../src/date-picker'
import { DateRangePicker } from '../src/date-range-picker'
import { Field } from '../src/field'
import { MonthPicker } from '../src/month-picker'
import { MonthRangePicker } from '../src/month-range-picker'
import { WeekCalendar } from '../src/week-calendar'
import { WeekPicker } from '../src/week-picker'
import { YearPicker } from '../src/year-picker'
import { YearRangePicker } from '../src/year-range-picker'

// The idiom audit of the eight picker components (BN-500 to BN-503): it ran on the code before the
// move onto dom's picker and week primitives, and passes unchanged on the code after it.

const TODAY = '2026-11-07'

beforeEach(() => {
  reset()
})

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

const settle = async () => {
  flush()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 30))
  flush()
}

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = async (element: HTMLElement | null) => {
  element!.click()
  await settle()
}
const key = async (element: HTMLElement, init: KeyboardEventInit) => {
  element.focus()
  flush()
  element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }))
  await settle()
}
const inputNames = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[name]')).map((input) => input.name)

interface Kind {
  name: string
  Parts: any
  range: boolean
  label: string
  value: unknown
  other: unknown
  preset: unknown
  presetReason: string
}

const KINDS: Kind[] = [
  {
    name: 'DatePicker',
    Parts: DatePicker,
    range: false,
    label: 'Choose date',
    value: '2026-11-07',
    other: '2026-12-25',
    preset: '2026-11-12',
    presetReason: 'item-press',
  },
  {
    name: 'DateRangePicker',
    Parts: DateRangePicker,
    range: true,
    label: 'Choose dates',
    value: { start: '2026-11-05', end: '2026-11-07' },
    other: { start: '2026-12-01', end: '2026-12-03' },
    preset: { start: '2026-11-10', end: '2026-11-14' },
    presetReason: 'item-press',
  },
  {
    name: 'MonthPicker',
    Parts: MonthPicker,
    range: false,
    label: 'Choose month',
    value: '2026-11',
    other: '2027-02',
    preset: '2026-12',
    presetReason: 'item-press',
  },
  {
    name: 'MonthRangePicker',
    Parts: MonthRangePicker,
    range: true,
    label: 'Choose months',
    value: { start: '2026-03', end: '2026-09' },
    other: { start: '2027-01', end: '2027-02' },
    preset: { start: '2026-04', end: '2026-05' },
    presetReason: 'item-press',
  },
  {
    name: 'YearPicker',
    Parts: YearPicker,
    range: false,
    label: 'Choose year',
    value: '2026',
    other: '2029',
    preset: '2027',
    presetReason: 'item-press',
  },
  {
    name: 'YearRangePicker',
    Parts: YearRangePicker,
    range: true,
    label: 'Choose years',
    value: { start: '2024', end: '2028' },
    other: { start: '2030', end: '2031' },
    preset: { start: '2025', end: '2026' },
    presetReason: 'item-press',
  },
]

function Body(props: { kind: Kind; children?: JSX.Element }) {
  const P = props.kind.Parts
  return (
    <>
      <P.Control data-testid="control" aria-label="Period">
        {props.kind.range ? (
          <>
            <P.Input type="start" data-testid="start" />
            <P.Separator data-testid="separator">to</P.Separator>
            <P.Input type="end" data-testid="end" />
            <P.Clear data-testid="clear">x</P.Clear>
          </>
        ) : (
          <P.Input data-testid="input" />
        )}
        <P.Trigger data-testid="trigger">Open</P.Trigger>
      </P.Control>
      {props.children}
      <P.Portal>
        <P.Positioner>
          <P.Popup data-testid="popup">
            <P.Calendar data-testid="calendar" />
            <P.Preset data-testid="preset" value={props.kind.preset}>
              Preset
            </P.Preset>
            <P.Close data-testid="close">Close</P.Close>
          </P.Popup>
        </P.Positioner>
      </P.Portal>
    </>
  )
}

function mount(kind: Kind, rootProps: Record<string, unknown> = {}, children?: JSX.Element) {
  const P = kind.Parts
  return render(() => (
    <P.Root locale="en-US" today={TODAY} {...rootProps}>
      <Body kind={kind}>{children}</Body>
    </P.Root>
  ))
}

describe.each(KINDS)('$name idioms', (kind) => {
  it('renders the control, its inputs and the trigger, and no popup', () => {
    mount(kind, { defaultValue: kind.value })
    flush()
    expect(q('control')).toBeTruthy()
    expect(q('trigger')).toBeTruthy()
    expect(q('popup')).toBe(null)
    expect(q('control')).not.toHaveAttribute('data-popup-open')
    expect(q('trigger')!.getAttribute('aria-label')).toMatch(/^(Choose|Change) /)
    expect(q('trigger')).toHaveAttribute('type', 'button')
  })

  it('opens the named popup with the calendar from the trigger and closes with Close', async () => {
    const onOpenChange = vi.fn()
    mount(kind, { onOpenChange })
    flush()
    expect(q('trigger')!.getAttribute('aria-label')).toBe(kind.label)
    await click(q('trigger'))
    expect(q('popup')).toHaveAttribute('aria-label', kind.label)
    expect(q('popup')).toHaveAttribute('role', 'dialog')
    expect(q('calendar')).toBeTruthy()
    expect(q('control')).toHaveAttribute('data-popup-open')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await click(q('close'))
    expect(q('popup')).toBe(null)
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('close-press')
    expect(q('control')).not.toHaveAttribute('data-popup-open')
  })

  it('keeps a canceled open request closed and names the popup by the author', async () => {
    mount(kind, { onOpenChange: (_: boolean, details: { cancel(): void }) => details.cancel() })
    flush()
    await click(q('trigger'))
    expect(q('popup')).toBe(null)
    const named = mount(kind, { defaultOpen: true })
    await settle()
    expect(named.baseElement.querySelectorAll('[role="dialog"]').length).toBeGreaterThan(0)
  })

  it('opens with defaultOpen and follows a controlled open', async () => {
    const [open, setOpen] = createSignal(false)
    render(() => {
      const P = kind.Parts
      return (
        <P.Root locale="en-US" today={TODAY} open={open()}>
          <P.Trigger data-testid="trigger-2">Open</P.Trigger>
          <P.Portal>
            <P.Positioner>
              <P.Popup data-testid="popup-2">x</P.Popup>
            </P.Positioner>
          </P.Portal>
        </P.Root>
      )
    })
    await settle()
    expect(q('popup-2')).toBe(null)
    setOpen(true)
    await settle()
    expect(q('popup-2')).toBeTruthy()
    setOpen(false)
    await settle()
    expect(q('popup-2')).toBe(null)
  })

  it('opens with Alt+ArrowDown on the control and closes with Alt+ArrowUp in the popup', async () => {
    mount(kind)
    flush()
    const segment = document.querySelector<HTMLElement>('input[data-type]')!
    await key(segment, { key: 'ArrowDown', altKey: true })
    expect(q('popup')).toBeTruthy()
    await key(q('popup')!, { key: 'ArrowUp', altKey: true })
    expect(q('popup')).toBe(null)
  })

  it('runs a consumer onKeyDown of the control before Alt+ArrowDown, which it can prevent', async () => {
    const P = kind.Parts
    render(() => (
      <P.Root locale="en-US" today={TODAY}>
        <P.Control aria-label="Period" onKeyDown={(event: KeyboardEvent) => event.preventDefault()}>
          <P.Input />
          <P.Trigger>Open</P.Trigger>
        </P.Control>
        <P.Portal>
          <P.Positioner>
            <P.Popup data-testid="popup">x</P.Popup>
          </P.Positioner>
        </P.Portal>
      </P.Root>
    ))
    flush()
    await key(document.querySelector<HTMLElement>('input[data-type]')!, {
      key: 'ArrowDown',
      altKey: true,
    })
    expect(q('popup')).toBe(null)
  })

  it('does not open while disabled, and marks a read only trigger aria-disabled', async () => {
    mount(kind, { disabled: true })
    flush()
    expect(q('trigger')).toBeDisabled()
    await click(q('trigger'))
    expect(q('popup')).toBe(null)
    const readOnly = mount(kind, { readOnly: true })
    flush()
    const triggers = readOnly.baseElement.querySelectorAll<HTMLElement>('[data-testid="trigger"]')
    const last = triggers[triggers.length - 1]
    expect(last).toHaveAttribute('aria-disabled', 'true')
    last.click()
    await settle()
    expect(q('popup')).toBe(null)
  })

  it('names the trigger from the value once there is one', () => {
    mount(kind, { defaultValue: kind.value })
    flush()
    expect(q('trigger')!.getAttribute('aria-label')).toMatch(/^Change /)
  })

  it('sets the value from a preset, selects it and closes, with the item-press reason', async () => {
    const onValueChange = vi.fn()
    mount(kind, { onValueChange })
    flush()
    await click(q('trigger'))
    expect(q('preset')).not.toHaveAttribute('data-selected')
    await click(q('preset'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(kind.preset)
    expect(onValueChange.mock.calls[0][1].reason).toBe(kind.presetReason)
    expect(q('popup')).toBe(null)
    await click(q('trigger'))
    expect(q('preset')).toHaveAttribute('data-selected')
  })

  it('does not call onValueChange for a controlled value, and follows it', async () => {
    const [value, setValue] = createSignal<unknown>(kind.value)
    const onValueChange = vi.fn()
    mount(kind, { value: value(), onValueChange })
    flush()
    await click(q('trigger'))
    await click(q('preset'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    setValue(kind.other)
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('submits the value under its name', () => {
    mount(kind, { name: 'period', defaultValue: kind.value })
    flush()
    const names = inputNames()
    if (kind.range) {
      expect(names).toContain('period-start')
      expect(names).toContain('period-end')
    } else {
      expect(names).toContain('period')
    }
  })

  it('takes disabled from its Field and shows the Field label as the name of the control', () => {
    const P = kind.Parts
    render(() => (
      <Field.Root disabled>
        <Field.Label data-testid="label">Period</Field.Label>
        <P.Root locale="en-US" today={TODAY}>
          <P.Control data-testid="control">
            {kind.range ? (
              <>
                <P.Input type="start" />
                <P.Input type="end" />
              </>
            ) : (
              <P.Input />
            )}
            <P.Trigger data-testid="trigger">Open</P.Trigger>
          </P.Control>
        </P.Root>
      </Field.Root>
    ))
    flush()
    expect(q('trigger')).toBeDisabled()
    const label = q('label')!
    const labelled = q('control')!.getAttribute('aria-labelledby') ?? ''
    const segment = document.querySelector<HTMLElement>('input[data-type]')!
    expect(
      labelled.split(' ').includes(label.id) ||
        (segment.getAttribute('aria-labelledby') ?? '').includes(label.id) ||
        segment.closest('[role="group"]')?.getAttribute('aria-labelledby')?.includes(label.id),
    ).toBe(true)
  })

  it('takes className, style and ref on the trigger and the control', () => {
    const P = kind.Parts
    let triggerRef: HTMLElement | undefined
    render(() => (
      <P.Root locale="en-US" today={TODAY}>
        <P.Control class="c" style={{ color: 'red' }} aria-label="Period" data-testid="control">
          <P.Input />
          <P.Trigger class="t" ref={(el: HTMLElement) => (triggerRef = el)} data-testid="trigger">
            Open
          </P.Trigger>
        </P.Control>
      </P.Root>
    ))
    flush()
    expect(q('control')).toHaveClass('c')
    expect(q('control')!.style.color).toBe('red')
    expect(q('trigger')).toHaveClass('t')
    expect(triggerRef).toBe(q('trigger'))
  })

  it('throws outside a Root with the missing context message', () => {
    const P = kind.Parts
    expect(message(() => <P.Trigger>Open</P.Trigger>)).toMatch(/DatePickerRootContext is missing/)
  })
})

describe.each(KINDS.filter((kind) => kind.range))('$name range idioms', (kind) => {
  it('renders a group control, an aria-hidden separator, two named inputs and a Clear', () => {
    mount(kind, { defaultValue: kind.value })
    flush()
    expect(q('control')).toHaveAttribute('role', 'group')
    expect(q('separator')).toHaveAttribute('aria-hidden', 'true')
    expect(q('start')).toHaveAttribute('role', 'group')
    expect(q('end')).toHaveAttribute('role', 'group')
    expect(q('start')!.getAttribute('aria-label')).toMatch(/^Start /)
    expect(q('end')!.getAttribute('aria-label')).toMatch(/^End /)
    expect(q('clear')).toHaveAttribute('type', 'button')
    expect(q('clear')).toHaveAttribute('tabindex', '-1')
  })

  it('clears both inputs and reports an empty value from Clear', async () => {
    const onValueChange = vi.fn()
    mount(kind, { defaultValue: kind.value, onValueChange })
    flush()
    expect(q('control')).not.toHaveAttribute('data-empty')
    await click(q('clear'))
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(q('clear')).toHaveAttribute('data-empty')
  })

  it('does not clear while read only', async () => {
    const onValueChange = vi.fn()
    mount(kind, { defaultValue: kind.value, readOnly: true, onValueChange })
    flush()
    await click(q('clear'))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

function Weeks(props: { prefix?: string }) {
  return (
    <>
      <WeekCalendar.Heading data-testid={`${props.prefix ?? ''}heading`} />
      <WeekCalendar.Grid>
        {(grid) => (
          <>
            <WeekCalendar.GridHeader>
              <WeekCalendar.GridRow>
                <WeekCalendar.WeekNumberHeaderCell>#</WeekCalendar.WeekNumberHeaderCell>
                <For each={grid.weekdays}>
                  {(weekday) => <WeekCalendar.HeaderCell weekday={weekday.index} />}
                </For>
              </WeekCalendar.GridRow>
            </WeekCalendar.GridHeader>
            <WeekCalendar.GridBody>
              <For each={grid.weeks}>
                {(entry) => (
                  <WeekCalendar.Row value={entry.week.start}>
                    <WeekCalendar.WeekNumber />
                    <For each={entry.days}>
                      {(day) => (
                        <WeekCalendar.Cell date={day.date}>
                          <WeekCalendar.Day />
                        </WeekCalendar.Cell>
                      )}
                    </For>
                  </WeekCalendar.Row>
                )}
              </For>
            </WeekCalendar.GridBody>
          </>
        )}
      </WeekCalendar.Grid>
    </>
  )
}

const WEEK_TODAY = '2026-11-11'
const row = (start: string) =>
  document.querySelector<HTMLElement>(`tr[role="row"][data-value="${start}"]`)!

describe('WeekCalendar idioms', () => {
  it('renders the group, the heading, the grid, the sections and the hidden input', () => {
    render(() => (
      <WeekCalendar.Root
        aria-label="Week"
        locale="en-US"
        today={WEEK_TODAY}
        name="week"
        defaultValue="2026-11-11"
      >
        <WeekCalendar.PrevButton data-testid="prev" />
        <WeekCalendar.NextButton data-testid="next" />
        <Weeks />
      </WeekCalendar.Root>
    ))
    flush()
    expect(document.querySelector('[role="group"]')).toHaveAttribute('aria-label', 'Week')
    expect(q('heading')!.textContent).toBe('November 2026')
    expect(q('heading')).toHaveAttribute('aria-live', 'polite')
    expect(document.querySelector('table')).toHaveAttribute('role', 'grid')
    expect(document.querySelector('thead')).toBeTruthy()
    expect(document.querySelector('tbody')).toBeTruthy()
    expect(document.querySelector('th[scope="col"][abbr]')).toBeTruthy()
    expect(row('2026-11-08')).toHaveAttribute('aria-selected', 'true')
    expect(document.querySelector('input[name="week"]')).toHaveValue('2026-11-08')
    expect(document.querySelector('[role="status"]')).toBeTruthy()
    expect(q('prev')).toHaveAttribute('type', 'button')
  })

  it('holds one tab stop, moves it with the arrow keys and chooses with Enter', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <WeekCalendar.Root
        aria-label="Week"
        locale="en-US"
        today={WEEK_TODAY}
        onValueChange={onValueChange}
      >
        <Weeks />
      </WeekCalendar.Root>
    ))
    flush()
    const stops = document.querySelectorAll('[role="row"][tabindex="0"]')
    expect(stops.length).toBe(1)
    await key(stops[0] as HTMLElement, { key: 'ArrowDown' })
    expect(document.activeElement).toBe(row('2026-11-15'))
    await key(document.activeElement as HTMLElement, { key: 'Enter' })
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('does not choose while disabled or read only, and pages with Next', async () => {
    const onValueChange = vi.fn()
    render(() => (
      <WeekCalendar.Root
        aria-label="Week"
        locale="en-US"
        today={WEEK_TODAY}
        readOnly
        onValueChange={onValueChange}
      >
        <WeekCalendar.NextButton data-testid="next" />
        <Weeks />
      </WeekCalendar.Root>
    ))
    flush()
    await click(row('2026-11-15'))
    expect(onValueChange).not.toHaveBeenCalled()
    await click(q('next'))
    expect(q('heading')!.textContent).toBe('December 2026')
  })

  it('submits under its name in a Field and takes the Field label as its name', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Week</Field.Label>
        <WeekCalendar.Root locale="en-US" today={WEEK_TODAY} name="w" data-testid="root">
          <Weeks />
        </WeekCalendar.Root>
      </Field.Root>
    ))
    flush()
    expect(q('root')!.getAttribute('aria-labelledby')).toBe(q('label')!.id)
    expect(inputNames()).toContain('w')
  })

  it('follows a controlled value and keeps it without a handler', async () => {
    const [value, setValue] = createSignal<DateString>('2026-11-01')
    render(() => (
      <WeekCalendar.Root aria-label="Week" locale="en-US" today={WEEK_TODAY} value={value()}>
        <Weeks />
      </WeekCalendar.Root>
    ))
    flush()
    expect(row('2026-11-01')).toHaveAttribute('aria-selected', 'true')
    await click(row('2026-11-15'))
    expect(row('2026-11-01')).toHaveAttribute('aria-selected', 'true')
    setValue('2026-11-22' as DateString)
    await settle()
    expect(row('2026-11-22')).toHaveAttribute('aria-selected', 'true')
  })

  it('warns once about a missing name, and a Day outside a Cell throws', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <WeekCalendar.Root locale="en-US" today={WEEK_TODAY}>
        <span />
      </WeekCalendar.Root>
    ))
    await settle()
    const mine = warn.mock.calls.filter((call) => String(call[0]).includes('no accessible name'))
    expect(mine.length).toBe(1)
    warn.mockRestore()
    expect(
      message(() => (
        <WeekCalendar.Root aria-label="Week" locale="en-US" today={WEEK_TODAY}>
          <WeekCalendar.Day />
        </WeekCalendar.Root>
      )),
    ).toMatch(/WeekCalendarCellContext is missing/)
  })
})

function WeekBody(props: { children?: JSX.Element }) {
  return (
    <>
      <WeekPicker.Trigger data-testid="trigger">
        <WeekPicker.Value data-testid="value" placeholder="Pick" />
      </WeekPicker.Trigger>
      {props.children}
      <WeekPicker.Portal>
        <WeekPicker.Positioner>
          <WeekPicker.Popup data-testid="popup">
            <WeekPicker.Calendar data-testid="calendar">
              <Weeks />
            </WeekPicker.Calendar>
            <WeekPicker.Close data-testid="close">Close</WeekPicker.Close>
          </WeekPicker.Popup>
        </WeekPicker.Positioner>
      </WeekPicker.Portal>
    </>
  )
}

const mountWeek = (rootProps: Record<string, unknown> = {}, children?: JSX.Element) =>
  render(() => (
    <WeekPicker.Root locale="en-US" today={WEEK_TODAY} {...rootProps}>
      <WeekBody>{children}</WeekBody>
    </WeekPicker.Root>
  ))

describe('WeekPicker idioms', () => {
  it('renders the trigger with the placeholder, the hidden input, and no popup', () => {
    mountWeek({ name: 'w' })
    flush()
    expect(q('trigger')).toHaveAttribute('data-placeholder')
    expect(q('value')!.textContent).toBe('Pick')
    expect(q('value')).toHaveAttribute('data-placeholder')
    expect(q('popup')).toBe(null)
    expect(inputNames()).toContain('w')
  })

  it('opens the named popup, shows the value text, picks a week and closes', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    mountWeek({ onValueChange, onOpenChange })
    flush()
    await click(q('trigger'))
    expect(q('popup')).toHaveAttribute('aria-label', 'Choose week')
    expect(q('calendar')).toHaveAttribute('aria-label', 'Choose week')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await click(row('2026-11-15'))
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-15')
    expect(q('popup')).toBe(null)
    expect(q('value')).not.toHaveAttribute('data-placeholder')
    expect(q('value')!.textContent).toMatch(/Week 47/)
  })

  it('names the close button and closes with Close', async () => {
    mountWeek({ defaultOpen: true })
    await settle()
    expect(q('close')).toHaveAttribute('aria-label', 'Close')
    await click(q('close'))
    expect(q('popup')).toBe(null)
  })

  it('does not open while disabled and marks a read only trigger aria-disabled', async () => {
    mountWeek({ disabled: true })
    flush()
    expect(q('trigger')).toBeDisabled()
    await click(q('trigger'))
    expect(q('popup')).toBe(null)
    const readOnly = mountWeek({ readOnly: true })
    flush()
    const triggers = readOnly.baseElement.querySelectorAll<HTMLElement>('[data-testid="trigger"]')
    const last = triggers[triggers.length - 1]
    expect(last).toHaveAttribute('aria-disabled', 'true')
  })

  it('names the trigger by the Field label and itself, and submits under the name', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Week</Field.Label>
        <WeekPicker.Root locale="en-US" today={WEEK_TODAY} name="w" defaultValue="2026-11-08">
          <WeekBody />
        </WeekPicker.Root>
      </Field.Root>
    ))
    flush()
    const labelledBy = q('trigger')!.getAttribute('aria-labelledby')!
    expect(labelledBy).toContain(q('label')!.id)
    expect(labelledBy).toContain(q('trigger')!.id)
    expect(document.querySelector('input[name="w"]')).toHaveValue('2026-11-08')
  })

  it('calls a function child of Value with the week, and keeps a canceled open closed', async () => {
    const children = vi.fn((week: { week: number } | null) => (week ? `W${week.week}` : 'none'))
    render(() => (
      <WeekPicker.Root
        locale="en-US"
        today={WEEK_TODAY}
        defaultValue="2026-11-08"
        onOpenChange={(_: boolean, details: { cancel(): void }) => details.cancel()}
      >
        <WeekPicker.Trigger data-testid="trigger">
          <WeekPicker.Value data-testid="value">{children}</WeekPicker.Value>
        </WeekPicker.Trigger>
        <WeekPicker.Portal>
          <WeekPicker.Positioner>
            <WeekPicker.Popup data-testid="popup">x</WeekPicker.Popup>
          </WeekPicker.Positioner>
        </WeekPicker.Portal>
      </WeekPicker.Root>
    ))
    flush()
    expect(q('value')!.textContent).toBe('W46')
    await click(q('trigger'))
    expect(q('popup')).toBe(null)
  })

  it('throws outside a Root with the missing context message', () => {
    expect(message(() => <WeekPicker.Trigger>Open</WeekPicker.Trigger>)).toMatch(
      /WeekPickerRootContext is missing/,
    )
  })
})
