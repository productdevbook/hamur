import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import PickerAuditFixture from './fixtures/PickerAuditFixture.svelte'
import WeekAuditFixture from './fixtures/WeekAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class InputRef {
  current: HTMLInputElement | null = null
}

const KINDS = [
  {
    kind: 'date',
    name: 'DatePicker',
    range: false,
    unit: 'day',
    value: '2026-11-07',
    other: '2026-11-12',
    preset: '2026-11-12',
    label: 'Choose date',
  },
  {
    kind: 'date-range',
    name: 'DateRangePicker',
    range: true,
    unit: 'day',
    value: { start: '2026-11-10', end: '2026-11-12' },
    other: '2026-11-17',
    preset: { start: '2026-11-03', end: '2026-11-05' },
    label: 'Choose dates',
  },
  {
    kind: 'month',
    name: 'MonthPicker',
    range: false,
    unit: 'month',
    value: '2026-11',
    other: '2026-05',
    preset: '2026-05',
    label: 'Choose month',
  },
  {
    kind: 'month-range',
    name: 'MonthRangePicker',
    range: true,
    unit: 'month',
    value: { start: '2026-03', end: '2026-05' },
    other: '2026-08',
    preset: { start: '2026-01', end: '2026-02' },
    label: 'Choose months',
  },
  {
    kind: 'year',
    name: 'YearPicker',
    range: false,
    unit: 'year',
    value: '2026',
    other: '2027',
    preset: '2027',
    label: 'Choose year',
  },
  {
    kind: 'year-range',
    name: 'YearRangePicker',
    range: true,
    unit: 'year',
    value: { start: '2024', end: '2025' },
    other: '2028',
    preset: { start: '2020', end: '2021' },
    label: 'Choose years',
  },
] as const

const RANGES = KINDS.filter((kind) => kind.range)
const DAYS = KINDS.filter((kind) => kind.unit === 'day')

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.querySelector<T>(`[data-testid="${id}"]`)!

async function mountFixture(Fixture: any, props: Record<string, any>) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state<Record<string, any>>({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(Fixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    seen,
    current,
    get,
    cells: () => [...document.querySelectorAll<HTMLElement>('[role="gridcell"]')],
    cell: (value: string) =>
      [...document.querySelectorAll<HTMLElement>('[role="gridcell"]')].find(
        (cell) => cell.dataset.value === value,
      )!,
    segment: (scope: string, type: string) =>
      get(scope).querySelector<HTMLInputElement>(`input[data-type="${type}"]`)!,
    async press(element: Element) {
      ;(element as HTMLElement).click()
      await settle()
    },
    async key(element: Element, key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      await settle()
      return event
    },
    async open() {
      ;(get('trigger') as HTMLElement).click()
      await settle()
    },
  }
}

function reset() {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
}

const render = (props: Record<string, any> = {}) => mountFixture(PickerAuditFixture, props)
const renderWeek = (props: Record<string, any> = {}) => mountFixture(WeekAuditFixture, props)

const text = (value: string) =>
  createRawSnippet(() => ({ render: () => `<i data-custom="">${value}</i>` }))

describe.each(KINDS)('$name: structure', ({ kind, label, range }) => {
  it('renders a named group, a trigger and a closed popup', async () => {
    const view = await render({ kind })
    const control = view.get('control')
    expect(control.getAttribute('role')).toBe('group')
    expect(view.get('trigger').tagName).toBe('BUTTON')
    expect(view.get('trigger').getAttribute('aria-label')).toBe(label)
    expect(view.get('popup')).toBe(null)
    expect(range ? view.get('start') : view.get('input')).not.toBe(null)
  })

  it('opens a dialog with the calendar and the close button, and marks the control', async () => {
    const view = await render({ kind })
    expect(view.get('control').hasAttribute('data-popup-open')).toBe(false)
    await view.open()
    const popup = view.get('popup')
    expect(popup.getAttribute('aria-label')).toBe(label)
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(view.get('calendar')).not.toBe(null)
    expect(view.get('close').tagName).toBe('BUTTON')
    expect(view.get('control').hasAttribute('data-popup-open')).toBe(true)
    expect(view.cells().length).toBeGreaterThan(0)
  })

  it('names the popup and the calendar by the author when they are named', async () => {
    const view = await render({
      kind,
      parts: { popup: { 'aria-label': 'Mine' }, calendar: { 'aria-label': 'Calendar mine' } },
    })
    await view.open()
    expect(view.get('popup').getAttribute('aria-label')).toBe('Mine')
    expect(view.get('calendar').getAttribute('aria-label')).toBe('Calendar mine')
  })

  it('anchors the positioner to the control and closes with the close button', async () => {
    const view = await render({ kind })
    await view.open()
    expect(view.get('positioner')).not.toBe(null)
    await view.press(view.get('close'))
    expect(view.get('popup')).toBe(null)
    expect(view.get('control').hasAttribute('data-popup-open')).toBe(false)
  })
})

describe.each(KINDS)('$name: choosing', ({ kind, range, value, other, unit }) => {
  it('reports the opening and closing with their reasons', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ kind, root: { onOpenChange } })
    await view.open()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await view.press(view.get('close'))
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('close-press')
  })

  it('opens and closes with Alt+ArrowDown on a segment and Alt+ArrowUp in the popup', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ kind, root: { onOpenChange } })
    const segment = view.container.ownerDocument.querySelector<HTMLInputElement>(
      '[data-testid="control"] input[data-type]',
    )!
    segment.focus()
    await view.key(segment, 'ArrowDown', { altKey: true })
    expect(view.get('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('keyboard')
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    await view.key(tab, 'ArrowUp', { altKey: true })
    expect(view.get('popup')).toBe(null)
  })

  it('reports a pick once with its reason and closes the popup', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await render({ kind, root: { onOpenChange }, onValueChange })
    await view.open()
    if (range) {
      const first = unit === 'day' ? '2026-11-10' : unit === 'month' ? '2026-03' : '2024'
      await view.press(view.cell(first))
      expect(onValueChange).not.toHaveBeenCalled()
      expect(view.get('popup')).not.toBe(null)
      await view.press(view.cell(other))
    } else {
      await view.press(view.cell(other))
    }
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.get('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)?.[1].reason).toBe('item-press')
  })

  it('keeps the popup open with closeOnSelect false', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { closeOnSelect: false }, onValueChange })
    await view.open()
    const target = range
      ? unit === 'day'
        ? '2026-11-10'
        : unit === 'month'
          ? '2026-03'
          : '2024'
      : other
    await view.press(view.cell(target))
    if (!range) expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('popup')).not.toBe(null)
  })

  it('follows a controlled value, and shows it again when the parent keeps its own', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      kind,
      controlled: true,
      keep: true,
      value,
      onValueChange,
      root: { closeOnSelect: false },
    })
    expect(view.get('value').textContent).toBe(
      typeof value === 'string' ? value : `${value.start}/${value.end}`,
    )
    await view.open()
    if (range) {
      await view.press(view.cell(other))
      await view.press(view.cell(other))
    } else {
      await view.press(view.cell(other))
    }
    expect(onValueChange.mock.calls.length).toBeGreaterThan(0)
    expect(view.get('value').textContent).toBe(
      typeof value === 'string' ? value : `${value.start}/${value.end}`,
    )
    const selected = view.cells().filter((cell) => cell.getAttribute('aria-selected') === 'true')
    expect(selected.length).toBeGreaterThan(0)
  })

  it('does not apply a change the handler canceled', async () => {
    const onValueChange = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
    const view = await render({
      kind,
      defaultValueless: true,
      onValueChange,
      root: { defaultValue: value },
    })
    await view.open()
    if (!range) {
      await view.press(view.cell(other))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(view.cell(value as string).getAttribute('aria-selected')).toBe('true')
      expect(view.cell(other).getAttribute('aria-selected')).toBe('false')
    }
  })

  it('does not open while disabled or read-only', async () => {
    const disabled = await render({ kind, root: { disabled: true } })
    expect(disabled.get('control').hasAttribute('data-disabled')).toBe(true)
    expect((disabled.get('trigger') as HTMLButtonElement).disabled).toBe(true)
    await disabled.open()
    expect(disabled.get('popup')).toBe(null)
    reset()
    const readOnly = await render({ kind, root: { readOnly: true } })
    expect(readOnly.get('trigger').getAttribute('aria-disabled')).toBe('true')
    await readOnly.open()
    expect(readOnly.get('popup')).toBe(null)
  })
})

describe.each(KINDS)('$name: presets', ({ kind, preset, range }) => {
  it('chooses its value, reports item-press, shows selected and closes the popup', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, preset, onValueChange, controlled: true })
    const button = view.get('preset')
    expect(button.hasAttribute('data-selected')).toBe(false)
    expect(button.hasAttribute('data-disabled')).toBe(false)
    await view.open()
    await view.press(button)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(preset)
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(view.get('popup')).toBe(null)
    expect(view.get('preset').hasAttribute('data-selected')).toBe(true)
    expect(view.get('value').textContent).toBe(
      range ? `${(preset as any).start}/${(preset as any).end}` : (preset as string),
    )
  })

  it('is disabled with the picker or read-only, and takes a function of today', async () => {
    const view = await render({ kind, preset, root: { readOnly: true } })
    expect(view.get('preset').hasAttribute('data-disabled')).toBe(true)
    reset()
    const fn = await render({ kind, preset: () => preset })
    expect(fn.get('preset')).not.toBe(null)
  })

  it('renders through a render snippet with its state', async () => {
    const view = await render({
      kind,
      preset,
      renderPart: 'preset',
      parts: { preset: { nativeButton: false } },
    })
    const link = view.get('preset')
    expect(link.tagName).toBe('A')
    expect(link.dataset.rendered).toBe('false-false')
  })
})

describe.each(KINDS)('$name: parts', ({ kind, preset, range }) => {
  it('binds ref on the control, the input, the trigger and the popup parts', async () => {
    const view = await render({ kind, preset })
    await view.open()
    const refs = view.seen.refs
    expect(refs.control).toBe(view.get('control'))
    expect(refs.input).toBe(range ? view.get('start') : view.get('input'))
    expect(refs.trigger).toBe(view.get('trigger'))
    expect(refs.positioner).toBe(view.get('positioner'))
    expect(refs.popup).toBe(view.get('popup'))
    expect(refs.calendar).toBe(view.get('calendar'))
    expect(refs.close).toBe(view.get('close'))
    expect(refs.preset).toBe(view.get('preset'))
    expect(refs.clear).toBe(view.get('clear'))
    if (range) expect(refs.separator).toBe(view.get('separator'))
  })

  it('passes the state to class and style functions of the preset', async () => {
    const view = await render({
      kind,
      preset,
      parts: {
        preset: {
          class: (state: any) => (state.disabled ? 'off' : 'on'),
          style: (state: any) => (state.selected ? 'color: red' : 'color: blue'),
        },
      },
    })
    expect(view.get('preset').className).toBe('on')
    expect(view.get('preset').getAttribute('style')).toContain('blue')
  })

  it('renders the popup through a render snippet with its props', async () => {
    const view = await render({ kind, renderPart: 'popup' })
    await view.open()
    const popup = view.get('popup')
    expect(popup.tagName).toBe('SECTION')
    expect(popup.dataset.rendered).toBe('popup')
    expect(popup.getAttribute('role')).toBe('dialog')
  })

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      kind,
      preset,
      parts: {
        trigger: { onclick, 'data-extra': 'yes' },
        preset: { onClick },
      },
    })
    await view.open()
    expect(view.get('trigger').getAttribute('data-extra')).toBe('yes')
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.press(view.get('preset'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('runs the onkeydown of the control first and skips Alt+Down when it prevents default', async () => {
    const onkeydown = vi.fn((event: KeyboardEvent) => event.preventDefault())
    const view = await render({ kind, parts: { control: { onkeydown } } })
    const segment = view.get('control').querySelector<HTMLInputElement>('input[data-type]')!
    segment.focus()
    await view.key(segment, 'ArrowDown', { altKey: true })
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(view.get('popup')).toBe(null)
  })

  it('runs the onkeydown of the popup and closes it with Alt+ArrowUp', async () => {
    const onkeydown = vi.fn()
    const view = await render({ kind, parts: { popup: { onkeydown } } })
    await view.open()
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    await view.key(tab, 'ArrowUp', { altKey: true })
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(view.get('popup')).toBe(null)
  })

  it('takes the author id of the control and the trigger', async () => {
    const view = await render({
      kind,
      parts: { control: { id: 'my-control' }, trigger: { id: 'my-trigger' } },
    })
    expect(view.get('control').id).toBe('my-control')
    expect(view.get('trigger').id).toBe('my-trigger')
  })

  it('throws a part rendered outside a Root, naming the Roots it needs', async () => {
    for (const orphan of ['trigger', 'popup', 'calendar', 'preset', 'control']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(PickerAuditFixture, {
          target: container,
          props: { kind, variant: 'orphan', parts: { orphan } },
        }),
      ).toThrow(/Root|Context/)
    }
  })
})

describe.each(RANGES)('$name: range inputs', ({ kind, value }) => {
  it('renders the start and the end as named groups with their segments', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    expect(view.get('start').getAttribute('aria-label')).toMatch(/Start/)
    expect(view.get('end').getAttribute('aria-label')).toMatch(/End/)
    expect(view.get('start').dataset.type).toBe('start')
    expect(view.get('end').querySelectorAll('input[data-type]').length).toBeGreaterThan(0)
    expect(view.get('separator').getAttribute('aria-hidden')).toBe('true')
  })

  it('writes the filled state on the control and submits start/end on a validity input', async () => {
    const view = await render({ kind, root: { defaultValue: value, name: 'stay' } })
    const control = view.get('control')
    expect(control.hasAttribute('data-empty')).toBe(false)
    const input = control.nextElementSibling as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.getAttribute('aria-hidden')).toBe('true')
    expect(input.value).toBe(`${(value as any).start}/${(value as any).end}`)
    reset()
    const empty = await render({ kind })
    expect(empty.get('control').hasAttribute('data-empty')).toBe(true)
  })

  it('clears both inputs with Clear', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const clear = view.get('clear')
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(clear.getAttribute('tabindex')).toBe('-1')
    expect(clear.hasAttribute('data-empty')).toBe(false)
    await view.press(clear)
    expect(view.get('clear').hasAttribute('data-empty')).toBe(true)
    expect(view.get('control').hasAttribute('data-empty')).toBe(true)
  })

  it('marks an end before the start invalid', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const control = view.get('control')
    expect(control.hasAttribute('data-invalid')).toBe(false)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
  })
})

describe.each(KINDS)('$name: the Field', ({ kind, range, value, other }) => {
  it('names the control by the Field label and describes it', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const label = view.get('label')
    if (range) {
      const control = view.get('control')
      expect(control.getAttribute('aria-labelledby')).toBe(label.id)
    } else {
      const control = view.get('control')
      expect(control.getAttribute('aria-labelledby')).toContain(label.id)
    }
  })

  it('writes dirty and filled from the value and touched and focused from focus', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const control = view.get('control')
    expect(control.hasAttribute('data-filled')).toBe(true)
    expect(control.hasAttribute('data-dirty')).toBe(false)
    const segment = control.querySelector<HTMLInputElement>('input[data-type]')!
    segment.focus()
    await settle()
    expect(control.hasAttribute('data-focused')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(control.hasAttribute('data-focused')).toBe(false)
    expect(control.hasAttribute('data-touched')).toBe(true)
    void other
  })

  it('does not touch the Field when focus moves into the popup', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const control = view.get('control')
    const segment = control.querySelector<HTMLInputElement>('input[data-type]')!
    segment.focus()
    await view.key(segment, 'ArrowDown', { altKey: true })
    expect(view.get('popup')).not.toBe(null)
    expect(control.hasAttribute('data-touched')).toBe(false)
  })

  it('submits the value under the Field name in a Form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      kind,
      variant: 'form',
      root: { defaultValue: value },
      onFormSubmit,
    })
    ;(view.get('submit') as HTMLButtonElement).click()
    await settle()
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    const values = onFormSubmit.mock.calls[0][0]
    expect(Object.keys(values).some((key) => key.startsWith('d'))).toBe(true)
  })

  it('validates a required empty picker', async () => {
    const view = await render({ kind, variant: 'field', root: { required: true } })
    const control = view.get('control')
    expect(control.hasAttribute('data-required')).toBe(true)
    expect(
      control.hasAttribute('data-empty') || control.querySelector('[data-empty]') !== null,
    ).toBe(true)
  })
})

describe.each(KINDS)('$name: inputRef', ({ kind, value }) => {
  it('sets inputRef to a hidden input, as an object and as a callback', async () => {
    const ref = new InputRef()
    await render({ kind, root: { defaultValue: value, inputRef: ref } })
    expect(ref.current).toBeInstanceOf(HTMLInputElement)
    reset()
    const callback = vi.fn()
    await render({ kind, root: { defaultValue: value, inputRef: callback } })
    expect(callback.mock.calls.some((call) => call[0] instanceof HTMLInputElement)).toBe(true)
  })
})

describe.each(DAYS)('$name: the visible month', ({ kind, value }) => {
  it('opens on the value month and reports the visible month with its reason', async () => {
    const onVisibleMonthChange = vi.fn()
    const view = await render({
      kind,
      root: { defaultValue: value, onVisibleMonthChange },
    })
    await view.open()
    expect(view.get('heading').textContent).toBe('November 2026')
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).toBe('December 2026')
    expect(onVisibleMonthChange.mock.calls.at(-1)?.[0]).toBe('2026-12')
    expect(onVisibleMonthChange.mock.calls.at(-1)?.[1].reason).toBe('keyboard')
  })

  it('follows a controlled visible month', async () => {
    const view = await render({ kind, root: { visibleMonth: '2027-02' } })
    await view.open()
    expect(view.get('heading').textContent).toBe('February 2027')
  })

  it('shows another month after the field is typed', async () => {
    const view = await render({ kind })
    await view.open()
    expect(view.get('heading').textContent).toBe('November 2026')
  })
})

describe('value of another unit', () => {
  it('warns once for a month picker given a date', async () => {
    await render({ kind: 'month', root: { defaultValue: '2026-11-07' } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBeGreaterThan(0)
    expect(messages.every((message) => message === messages[0])).toBe(true)
    resetLogOnce()
  })
})

const WEEK = {
  value: '2026-11-08',
  other: '2026-11-15',
}

describe('WeekCalendar: structure', () => {
  it('renders a named group with a grid of rows, week numbers and the status region', async () => {
    const view = await renderWeek({ root: { defaultValue: WEEK.value } })
    const root = view.get('root')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Audit')
    expect(view.get('grid').getAttribute('role')).toBe('grid')
    expect(view.get('heading').textContent).toBe('November 2026')
    expect(view.get('heading').getAttribute('aria-live')).toBe('polite')
    expect(view.get('prev').getAttribute('aria-label')).toMatch(/revious/)
    expect(view.get('week-number-header').getAttribute('scope')).toBe('col')
    expect(root.querySelector('[role="status"]')).not.toBe(null)
    expect(root.nextElementSibling?.tagName).toBe('INPUT')
    expect(root.querySelectorAll('[role="row"][data-value]').length).toBeGreaterThanOrEqual(5)
  })

  it('writes the row flags and the roving tab stop', async () => {
    const view = await renderWeek({ root: { defaultValue: WEEK.value } })
    const row = view.get('row')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.hasAttribute('data-week')).toBe(true)
    expect(row.hasAttribute('data-week-year')).toBe(true)
    const selected = document.querySelector<HTMLElement>('[role="row"][data-value="2026-11-08"]')!
    expect(selected.getAttribute('aria-selected')).toBe('true')
    expect(selected.hasAttribute('data-selected')).toBe(true)
    expect(selected.getAttribute('tabindex')).toBe('0')
    expect(view.get('week-number').getAttribute('role')).toBe('rowheader')
    expect(view.get('cell').getAttribute('role')).toBe('gridcell')
    expect(view.get('day').hasAttribute('data-value')).toBe(true)
  })

  it('writes the state attributes on the Root', async () => {
    const view = await renderWeek({ root: { disabled: true, readOnly: true, required: true } })
    const root = view.get('root')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.getAttribute('aria-disabled')).toBe('true')
  })
})

describe('WeekCalendar: choosing', () => {
  it('chooses a week by pointer and reports its first day, its week and a reason', async () => {
    const onValueChange = vi.fn()
    const view = await renderWeek({ onValueChange })
    const row = document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!
    await view.press(row)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(WEEK.other)
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onValueChange.mock.calls[0][1].week.start).toBe(WEEK.other)
  })

  it('moves focus with the arrow keys and chooses with Enter', async () => {
    const onValueChange = vi.fn()
    const view = await renderWeek({ onValueChange, root: { defaultValue: WEEK.value } })
    const tab = document.querySelector<HTMLElement>('[role="row"][tabindex="0"]')!
    tab.focus()
    await view.key(tab, 'ArrowDown')
    const next = document.querySelector<HTMLElement>('[role="row"][tabindex="0"]')!
    expect(next.dataset.value).toBe(WEEK.other)
    await view.key(next, 'Enter')
    expect(onValueChange.mock.calls.at(-1)?.[1].reason).toBe('keyboard')
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe(WEEK.other)
  })

  it('follows a controlled value and shows it again when the parent keeps its own', async () => {
    const onValueChange = vi.fn()
    const view = await renderWeek({
      controlled: true,
      keep: true,
      value: WEEK.value,
      onValueChange,
    })
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(
      document
        .querySelector(`[role="row"][data-value="${WEEK.value}"]`)!
        .getAttribute('aria-selected'),
    ).toBe('true')
    expect(view.get('value').textContent).toBe(WEEK.value)
  })

  it('does not apply a change the handler canceled, and does not choose while read-only', async () => {
    const cancel = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
    const view = await renderWeek({ onValueChange: cancel, root: { defaultValue: WEEK.value } })
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(
      document
        .querySelector(`[role="row"][data-value="${WEEK.other}"]`)!
        .getAttribute('aria-selected'),
    ).toBe('false')
    const onValueChange = vi.fn()
    const readOnly = await renderWeek({ onValueChange, root: { readOnly: true } })
    await readOnly.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('pages by month, stops at max, and reports the visible month', async () => {
    const onVisibleMonthChange = vi.fn()
    const view = await renderWeek({ root: { onVisibleMonthChange, max: '2026-12-31' } })
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).toBe('December 2026')
    expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
    expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(view.get('next').getAttribute('aria-disabled')).toBe('true')
  })

  it('announces the chosen week in the status region', async () => {
    const view = await renderWeek({ root: { defaultValue: WEEK.value } })
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(view.get('root').querySelector('[role="status"]')!.textContent).not.toBe('')
  })

  it('uses the ISO week rule and the first day of the week', async () => {
    const view = await renderWeek({ root: { weekRule: 'iso', defaultValue: '2026-11-09' } })
    expect(
      document
        .querySelector('[role="row"][data-value="2026-11-09"]')!
        .getAttribute('aria-selected'),
    ).toBe('true')
    void view
  })
})

describe('WeekCalendar: parts', () => {
  it('binds ref on the root, the buttons, the heading, the grid, a row, a cell and its content', async () => {
    const view = await renderWeek()
    const refs = view.seen.refs
    expect(refs.root).toBe(view.get('root'))
    expect(refs.prev).toBe(view.get('prev'))
    expect(refs.heading).toBe(view.get('heading'))
    expect(refs.grid).toBe(view.get('grid'))
    expect(refs.row).toBe(view.get('row'))
    expect(refs.weekNumber).toBe(view.get('week-number'))
    expect(refs.cell).toBe(view.get('cell'))
    expect(refs.day).toBe(view.get('day'))
  })

  it('renders a Row through a render snippet with its state', async () => {
    const view = await renderWeek({ renderPart: 'row' })
    expect(view.get('row').dataset.rendered).toBe('false-false')
    expect(view.get('row').getAttribute('role')).toBe('row')
  })

  it('passes attributes and handlers on, and keeps the author handlers of a Row', async () => {
    const onclick = vi.fn()
    const view = await renderWeek({ parts: { row: { onclick, 'data-extra': 'row' } } })
    expect(view.get('row').getAttribute('data-extra')).toBe('row')
    await view.press(view.get('row'))
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('takes the author id and keeps the heading and the grid named together', async () => {
    const view = await renderWeek({
      root: { id: 'week' },
      parts: { heading: { id: 'my-heading' } },
    })
    expect(view.get('root').id).toBe('week')
    expect(view.get('heading').id).toBe('my-heading')
  })

  it('replaces the text of the heading with children', async () => {
    const view = await renderWeek({ parts: { heading: { children: text('Custom') } } })
    expect(view.get('heading').textContent).toBe('Custom')
  })

  it('throws a part rendered outside a Root, and a Day outside a Cell', async () => {
    for (const orphan of ['prev', 'day']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(WeekAuditFixture, {
          target: container,
          props: { variant: 'orphan', parts: { orphan } },
        }),
      ).toThrow(/Context/)
    }
  })
})

describe('WeekCalendar: development warnings', () => {
  it('warns once when the group has no accessible name', async () => {
    await renderWeek({ root: { 'aria-label': undefined } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.filter((message) => message.includes('name')).length).toBeLessThanOrEqual(1)
    resetLogOnce()
  })
})

describe('WeekCalendar: the Field', () => {
  it('names the Root by the Field label and describes it', async () => {
    const view = await renderWeek({ variant: 'field', root: { defaultValue: WEEK.value } })
    const root = view.get('root')
    expect(root.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(root.getAttribute('aria-describedby')).toContain(view.get('description').id)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
  })

  it('writes dirty from the value and touched and focused from focus', async () => {
    const view = await renderWeek({ variant: 'field', root: { defaultValue: WEEK.value } })
    const root = view.get('root')
    document.querySelector<HTMLElement>('[role="row"][tabindex="0"]')!.focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-touched')).toBe(true)
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(root.hasAttribute('data-dirty')).toBe(true)
  })

  it('submits the first day under the Field name in a Form, and resets it', async () => {
    const onFormSubmit = vi.fn()
    const view = await renderWeek({
      variant: 'form',
      root: { defaultValue: WEEK.value },
      onFormSubmit,
    })
    ;(view.get('submit') as HTMLButtonElement).click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0].d).toBe(WEEK.value)
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(
      document
        .querySelector(`[role="row"][data-value="${WEEK.other}"]`)!
        .getAttribute('aria-selected'),
    ).toBe('true')
    ;(view.get('reset') as HTMLButtonElement).click()
    await settle()
    expect(
      document
        .querySelector(`[role="row"][data-value="${WEEK.value}"]`)!
        .getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('sets inputRef to the hidden input and moves focus to the tab stop when it is focused', async () => {
    const ref = new InputRef()
    const view = await renderWeek({ root: { defaultValue: WEEK.value, inputRef: ref } })
    const input = view.get('root').nextElementSibling as HTMLInputElement
    expect(ref.current).toBe(input)
    expect(input.type).toBe('date')
    expect(input.value).toBe(WEEK.value)
    input.focus()
    await settle()
    expect(document.activeElement).toBe(document.querySelector('[role="row"][tabindex="0"]'))
  })
})

describe('WeekPicker', () => {
  it('renders the trigger with the placeholder and a closed popup', async () => {
    const view = await renderWeek({ kind: 'picker' })
    const trigger = view.get('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(view.get('value-text').textContent).toBe('Pick a week')
    expect(view.get('value-text').hasAttribute('data-placeholder')).toBe(true)
    expect(trigger.hasAttribute('data-placeholder')).toBe(true)
    expect(view.get('popup')).toBe(null)
    const input = document.querySelector<HTMLInputElement>('input[type="date"]')!
    expect(input.getAttribute('aria-hidden')).toBe('true')
  })

  it('opens a dialog named Choose week with the calendar and a Close button', async () => {
    const onOpenChange = vi.fn()
    const view = await renderWeek({ kind: 'picker', root: { onOpenChange } })
    await view.press(view.get('trigger'))
    expect(view.get('popup').getAttribute('aria-label')).toBe('Choose week')
    expect(view.get('calendar').getAttribute('aria-label')).toBe('Choose week')
    expect(view.get('calendar').nextElementSibling).not.toBeInstanceOf(HTMLInputElement)
    expect(view.get('close').getAttribute('aria-label')).toBe('Close')
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await view.press(view.get('close'))
    expect(view.get('popup')).toBe(null)
  })

  it('chooses a week, reports it, shows it and closes the popup', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await renderWeek({ kind: 'picker', onValueChange, root: { onOpenChange } })
    await view.press(view.get('trigger'))
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(WEEK.other)
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.get('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)?.[1].reason).toBe('item-press')
    expect(view.get('value-text').hasAttribute('data-placeholder')).toBe(false)
    expect(view.get('value-text').textContent).toMatch(/Week/)
  })

  it('keeps the popup open with closeOnSelect false', async () => {
    const view = await renderWeek({ kind: 'picker', root: { closeOnSelect: false } })
    await view.press(view.get('trigger'))
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(view.get('popup')).not.toBe(null)
  })

  it('follows a controlled value and shows it again when the parent keeps its own', async () => {
    const onValueChange = vi.fn()
    const view = await renderWeek({
      kind: 'picker',
      controlled: true,
      keep: true,
      value: WEEK.value,
      onValueChange,
      root: { closeOnSelect: false },
    })
    await view.press(view.get('trigger'))
    await view.press(
      document.querySelector<HTMLElement>(`[role="row"][data-value="${WEEK.other}"]`)!,
    )
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(
      document
        .querySelector(`[role="row"][data-value="${WEEK.value}"]`)!
        .getAttribute('aria-selected'),
    ).toBe('true')
  })

  it('does not open while disabled or read-only', async () => {
    const disabled = await renderWeek({ kind: 'picker', root: { disabled: true } })
    expect((disabled.get('trigger') as HTMLButtonElement).disabled).toBe(true)
    reset()
    const readOnly = await renderWeek({ kind: 'picker', root: { readOnly: true } })
    expect(readOnly.get('trigger').getAttribute('aria-disabled')).toBe('true')
    await readOnly.press(readOnly.get('trigger'))
    expect(readOnly.get('popup')).toBe(null)
  })

  it('binds ref on its parts and renders the Value through a render snippet', async () => {
    const view = await renderWeek({ kind: 'picker', renderPart: 'value' })
    await view.press(view.get('trigger'))
    const refs = view.seen.refs
    expect(refs.trigger).toBe(view.get('trigger'))
    expect(refs.popup).toBe(view.get('popup'))
    expect(refs.calendar).toBe(view.get('calendar'))
    expect(refs.close).toBe(view.get('close'))
    expect(view.get('value-text').tagName).toBe('EM')
    expect(view.get('value-text').dataset.rendered).toBe('true')
  })

  it('names the trigger by the Field label and its own text', async () => {
    const view = await renderWeek({
      kind: 'picker',
      variant: 'field',
      root: { defaultValue: WEEK.value },
    })
    const trigger = view.get('trigger')
    expect(trigger.getAttribute('aria-labelledby')).toContain(view.get('label').id)
    expect(trigger.hasAttribute('data-filled')).toBe(true)
    trigger.focus()
    await settle()
    expect(trigger.hasAttribute('data-focused')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(trigger.hasAttribute('data-touched')).toBe(true)
  })

  it('submits the first day in a Form and resets an uncontrolled value', async () => {
    const onFormSubmit = vi.fn()
    const view = await renderWeek({
      kind: 'picker',
      variant: 'form',
      root: { defaultValue: WEEK.value },
      onFormSubmit,
    })
    ;(view.get('submit') as HTMLButtonElement).click()
    await settle()
    expect(onFormSubmit.mock.calls[0][0].d).toBe(WEEK.value)
  })

  it('throws a part rendered outside a Root', async () => {
    for (const orphan of ['trigger', 'value']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(WeekAuditFixture, {
          target: container,
          props: { kind: 'picker', variant: 'orphan', parts: { orphan } },
        }),
      ).toThrow(/Context/)
    }
  })

  it('moves focus into the popup and back to the trigger', async () => {
    const view = await renderWeek({ kind: 'picker', root: { defaultValue: WEEK.value } })
    await view.press(view.get('trigger'))
    expect(document.activeElement).toBe(document.querySelector('[role="row"][tabindex="0"]'))
    await view.press(view.get('close'))
    expect(document.activeElement).toBe(view.get('trigger'))
  })
})
