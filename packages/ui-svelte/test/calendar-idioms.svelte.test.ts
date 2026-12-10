import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import CalendarAuditFixture from './fixtures/CalendarAuditFixture.svelte'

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
    kind: 'calendar',
    name: 'Calendar',
    unit: 'day',
    range: false,
    value: '2026-11-07',
    other: '2026-11-12',
    hidden: 'date',
    first: 'day',
  },
  {
    kind: 'range',
    name: 'RangeCalendar',
    unit: 'day',
    range: true,
    value: { start: '2026-11-10', end: '2026-11-12' },
    other: '2026-11-17',
    hidden: 'date',
    first: 'day',
  },
  {
    kind: 'month',
    name: 'MonthCalendar',
    unit: 'month',
    range: false,
    value: '2026-11',
    other: '2026-05',
    hidden: 'month',
    first: 'month',
  },
  {
    kind: 'month-range',
    name: 'MonthRangeCalendar',
    unit: 'month',
    range: true,
    value: { start: '2026-03', end: '2026-05' },
    other: '2026-08',
    hidden: 'month',
    first: 'month',
  },
  {
    kind: 'year',
    name: 'YearCalendar',
    unit: 'year',
    range: false,
    value: '2026',
    other: '2027',
    hidden: 'number',
    first: 'year',
  },
  {
    kind: 'year-range',
    name: 'YearRangeCalendar',
    unit: 'year',
    range: true,
    value: { start: '2024', end: '2025' },
    other: '2028',
    hidden: 'number',
    first: 'year',
  },
] as const

const DAYS = KINDS.filter((kind) => kind.unit === 'day')
const MONTHS = KINDS.filter((kind) => kind.unit === 'month')
const YEARS = KINDS.filter((kind) => kind.unit === 'year')
const SINGLES = KINDS.filter((kind) => !kind.range)
const RANGES = KINDS.filter((kind) => kind.range)

const text = (value: string) =>
  createRawSnippet(() => ({ render: () => `<i data-custom="">${value}</i>` }))

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state<Record<string, any>>({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(CalendarAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  const cells = () => [...container.querySelectorAll<HTMLElement>('[role="gridcell"]')]
  return {
    container,
    seen,
    current,
    get,
    cells,
    cell: (value: string) => cells().find((cell) => cell.dataset.value === value)!,
    inside: () => cells().filter((cell) => !cell.hasAttribute('data-outside-month')),
    hidden: () =>
      container.querySelector<HTMLInputElement>('input[aria-hidden="true"][tabindex="-1"]')!,
    inputs: () => [...container.querySelectorAll<HTMLInputElement>('input')],
    status: () => container.querySelector<HTMLElement>('[role="status"]')!,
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
    async hover(element: Element) {
      element.dispatchEvent(new Event('pointerenter'))
      await settle()
    },
  }
}

describe.each(KINDS)('$name: structure', ({ kind, unit, range, value, hidden }) => {
  it('renders a named group, then the hidden input and the status region as siblings', async () => {
    const view = await render({ kind, root: { defaultValue: value, name: 'n' } })
    const root = view.get('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Audit')
    expect(root.nextElementSibling).toBe(view.hidden())
    expect(view.hidden().type).toBe(hidden)
    expect(view.hidden().name).toBe(range ? 'n-start' : 'n')
    expect(view.hidden().value).not.toBe('')
    expect(view.hidden().getAttribute('aria-hidden')).toBe('true')
    expect(view.hidden().tabIndex).toBe(-1)
    const last = root.parentElement!.querySelector<HTMLElement>('[role="status"]')!
    expect(last).toBe(view.status())
    expect(last.tagName).toBe('SPAN')
    expect(last.nextElementSibling?.getAttribute('data-testid')).toBe('value')
    if (range) {
      expect(view.hidden().nextElementSibling?.tagName).toBe('INPUT')
      expect((view.hidden().nextElementSibling as HTMLInputElement).name).toBe('n-end')
    } else {
      expect(view.hidden().nextElementSibling).toBe(last)
    }
  })

  it('writes the state attributes on the Root', async () => {
    const empty = await render({ kind, root: { required: true, readOnly: true } })
    const root = empty.get('root')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(root.hasAttribute('data-filled')).toBe(false)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-range')).toBe(range)
    expect(root.getAttribute('data-view')).toBe(unit)
    expect(root.hasAttribute('data-multiple')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(empty.hidden().required).toBe(true)
    expect(empty.hidden().readOnly).toBe(true)
    const filled = await render({ kind, root: { defaultValue: value, disabled: true } })
    expect(filled.get('root').hasAttribute('data-empty')).toBe(false)
    expect(filled.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(filled.get('root').getAttribute('aria-disabled')).toBe('true')
    expect(filled.hidden().disabled).toBe(true)
    expect(filled.get('prev').getAttribute('aria-disabled')).toBe('true')
    expect(filled.get('prev').hasAttribute('disabled')).toBe(false)
  })

  it('renders the navigation buttons as named buttons, and the heading as a live region', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    for (const id of ['prev', 'next']) {
      const button = view.get(id)
      expect(button.tagName).toBe('BUTTON')
      expect(button.getAttribute('type')).toBe('button')
      expect(button.getAttribute('aria-label')).toBeTruthy()
    }
    const heading = view.get('heading')
    expect(heading.tagName).toBe('H2')
    expect(heading.textContent).not.toBe('')
    expect(heading.getAttribute('aria-live')).toBe('polite')
    expect(heading.getAttribute('aria-atomic')).toBe('true')
    expect(heading.id).not.toBe('')
  })

  it('renders the grid as a labelled grid of cells with the roving tab stop', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const grid = view.container.querySelector('table[role="grid"]')!
    expect(grid.getAttribute('aria-labelledby')).toBe(view.get('heading').id)
    expect(grid.getAttribute('aria-multiselectable')).toBe(range ? 'true' : null)
    const cells = view.cells()
    expect(cells.length).toBeGreaterThan(0)
    for (const cell of cells) {
      expect(cell.tagName).toBe('TD')
      expect(cell.getAttribute('data-value')).toBeTruthy()
      expect(['true', 'false']).toContain(cell.getAttribute('aria-selected'))
    }
    expect(cells.filter((cell) => cell.getAttribute('tabindex') === '0')).toHaveLength(1)
    expect(cells.filter((cell) => cell.getAttribute('tabindex') === '-1').length).toBe(
      cells.length - 1,
    )
  })
})

describe.each(DAYS)('$name: days', ({ kind }) => {
  it('renders the weekday header cells with their names', async () => {
    const view = await render({ kind })
    const header = view.get('header-cell')
    expect(header.tagName).toBe('TH')
    expect(header.getAttribute('scope')).toBe('col')
    expect(header.textContent).toBe('Sun')
    expect(header.getAttribute('abbr')).toBe('Sunday')
    expect(header.getAttribute('aria-label')).toBe('Sunday')
    expect(view.container.querySelectorAll('th')).toHaveLength(7)
  })

  it('names the heading by the visible month and the grid by the heading', async () => {
    const view = await render({ kind, root: { defaultVisibleMonth: '2026-11' } })
    expect(view.get('heading').textContent).toBe('November 2026')
    expect(view.get('grid').getAttribute('aria-labelledby')).toBe(view.get('heading').id)
    expect(view.get('grid').getAttribute('aria-label')).toBe('November 2026')
  })

  it('writes the day flags on the Cell and the Day', async () => {
    const view = await render({
      kind,
      root: {
        defaultValue:
          kind === 'calendar' ? '2026-11-07' : { start: '2026-11-10', end: '2026-11-12' },
      },
    })
    const today = view.cell('2026-11-07')
    expect(today.hasAttribute('data-today')).toBe(true)
    expect(today.getAttribute('aria-current')).toBe('date')
    expect(today.firstElementChild?.hasAttribute('data-today')).toBe(true)
    expect(today.firstElementChild?.tagName).toBe('SPAN')
    expect(today.firstElementChild?.textContent).toBe('7')
    expect(view.cell('2026-11-08').hasAttribute('data-weekend')).toBe(true)
    expect(view.cell('2026-11-09').hasAttribute('data-weekend')).toBe(false)
    const selected = view.cell(kind === 'calendar' ? '2026-11-07' : '2026-11-10')
    expect(selected.getAttribute('aria-selected')).toBe('true')
    expect(selected.hasAttribute('data-selected')).toBe(true)
    expect(selected.firstElementChild?.hasAttribute('data-selected')).toBe(true)
    expect(selected.getAttribute('aria-label')).toBeTruthy()
    const outside = view.cells().find((cell) => cell.hasAttribute('data-outside-month'))!
    expect(outside).toBeTruthy()
    expect(view.cells().every((cell) => cell.getAttribute('data-value')!.length === 10)).toBe(true)
  })

  it('does not render the Day of an outside day another visible month shows', async () => {
    const view = await render({ kind, root: { visibleMonths: 2, defaultVisibleMonth: '2026-11' } })
    expect(view.get('heading-1').textContent).toBe('December 2026')
    const grids = view.container.querySelectorAll('table[role="grid"]')
    expect(grids).toHaveLength(2)
    expect(grids[1].getAttribute('aria-labelledby')).toBe(view.get('heading-1').id)
    expect(view.get('heading-1').hasAttribute('aria-live')).toBe(false)
    const outside = [...grids[0].querySelectorAll('[role="gridcell"][data-outside-month]')]
    expect(outside.length).toBeGreaterThan(0)
    expect(outside.some((cell) => cell.firstElementChild === null)).toBe(true)
  })

  it('passes the month to the Grid children and hides the other views', async () => {
    const view = await render({ kind, children: true })
    expect(view.get('grid-data').textContent).toBe('2026-11|November 2026|5|7')
    expect(view.container.querySelector('table[role="grid"]')).toBe(view.get('grid'))
    expect(view.container.querySelectorAll('table')).toHaveLength(1)
  })

  it('moves to the previous and the next month with the buttons', async () => {
    const view = await render({ kind, root: { defaultVisibleMonth: '2026-11' } })
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).toBe('December 2026')
    await view.press(view.get('prev'))
    await view.press(view.get('prev'))
    expect(view.get('heading').textContent).toBe('October 2026')
  })

  it('keeps focus on a navigation button at the min bound and does not move', async () => {
    const view = await render({ kind, root: { min: '2026-11-01', defaultVisibleMonth: '2026-11' } })
    const prev = view.get('prev')
    expect(prev.getAttribute('aria-disabled')).toBe('true')
    expect(prev.hasAttribute('data-disabled')).toBe(true)
    expect(prev.hasAttribute('disabled')).toBe(false)
    await view.press(prev)
    expect(view.get('heading').textContent).toBe('November 2026')
    expect(view.get('next').hasAttribute('data-disabled')).toBe(false)
  })

  it('reports the visible month with its reason and keeps it when canceled', async () => {
    const onVisibleMonthChange = vi.fn()
    const view = await render({
      kind,
      root: { defaultVisibleMonth: '2026-11', onVisibleMonthChange },
    })
    await view.press(view.get('next'))
    expect(onVisibleMonthChange).toHaveBeenCalledTimes(1)
    expect(onVisibleMonthChange.mock.calls[0][0]).toBe('2026-12')
    expect(onVisibleMonthChange.mock.calls[0][1].reason).toBe('keyboard')
    const canceled = await render({
      kind,
      root: {
        defaultVisibleMonth: '2026-11',
        onVisibleMonthChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      },
    })
    await canceled.press(canceled.get('next'))
    expect(canceled.get('heading').textContent).toBe('November 2026')
  })

  it('follows a controlled visible month', async () => {
    const view = await render({ kind, root: { visibleMonth: '2026-03' } })
    expect(view.get('heading').textContent).toBe('March 2026')
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).toBe('March 2026')
  })

  it('marks disabled and unavailable days, and the first day of the week', async () => {
    const view = await render({
      kind,
      root: {
        isDateDisabled: (date: string) => date === '2026-11-18',
        isDateUnavailable: (date: string) => date === '2026-11-19',
        firstDayOfWeek: 1,
        fixedWeeks: true,
      },
    })
    expect(view.cell('2026-11-18').hasAttribute('data-disabled')).toBe(true)
    expect(view.cell('2026-11-18').getAttribute('aria-disabled')).toBe('true')
    expect(view.cell('2026-11-19').hasAttribute('data-unavailable')).toBe(true)
    expect(view.get('header-cell').textContent).toBe('Mon')
    expect(view.container.querySelectorAll('tbody tr')).toHaveLength(6)
    const onValueChange = vi.fn()
    const again = await render({
      kind,
      root: { isDateDisabled: (date: string) => date === '2026-11-18' },
      onValueChange,
    })
    await again.press(again.cell('2026-11-18'))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe.each(SINGLES)('$name: selecting', ({ kind, value, other }) => {
  it('selects a cell by pointer and reports the value once, with its reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value }, onValueChange })
    await view.press(view.cell(other))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(other)
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.cell(other).getAttribute('aria-selected')).toBe('true')
    expect(view.cell(other).hasAttribute('data-selected')).toBe(true)
    expect(view.cell(value as string).getAttribute('aria-selected')).toBe('false')
    expect(view.hidden().value).toBe(other)
    expect(view.get('root').hasAttribute('data-empty')).toBe(false)
  })

  it('moves focus with the arrow keys and selects with Enter, reporting a keyboard reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value }, onValueChange })
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    expect(tab.dataset.value).toBe(value)
    tab.focus()
    await view.key(tab, 'ArrowRight')
    const next = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    expect(next).not.toBe(tab)
    expect(document.activeElement).toBe(next)
    expect(next.hasAttribute('data-highlighted')).toBe(true)
    await view.key(next, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe(next.dataset.value)
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('swaps the arrow keys in a right to left direction', async () => {
    const view = await render({ kind, direction: 'rtl', root: { defaultValue: value } })
    const left = await render({ kind, root: { defaultValue: value } })
    const rtl = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    const ltr = left.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    rtl.focus()
    await view.key(rtl, 'ArrowRight')
    ltr.focus()
    await left.key(ltr, 'ArrowRight')
    const after = (v: typeof view) =>
      v.cells().find((cell) => cell.getAttribute('tabindex') === '0')!.dataset.value
    expect(after(view)).not.toBe(after(left))
  })

  it('deselects on a second press, unless the last value cannot be deselected', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value }, onValueChange })
    await view.press(view.cell(value as string))
    expect(onValueChange).toHaveBeenCalledWith(null, expect.objectContaining({ reason: 'pointer' }))
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
    const kept = vi.fn()
    const strict = await render({
      kind,
      root: { defaultValue: value, disallowEmptySelection: true },
      onValueChange: kept,
    })
    await strict.press(strict.cell(value as string))
    expect(strict.cell(value as string).getAttribute('aria-selected')).toBe('true')
  })

  it('selects several values with multiple, up to maxSelected', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      kind,
      root: { multiple: true, defaultValue: [value], maxSelected: 2 },
      onValueChange,
    })
    expect(view.get('root').hasAttribute('data-multiple')).toBe(true)
    expect(
      view.container.querySelector('table[role="grid"]')?.getAttribute('aria-multiselectable'),
    ).toBe('true')
    await view.press(view.cell(other))
    expect(new Set(onValueChange.mock.calls[0][0])).toEqual(new Set([value, other]))
    const third = view.inside().find((cell) => cell.getAttribute('aria-selected') === 'false')!
    await view.press(third)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('submits each value of multiple under the name as hidden inputs', async () => {
    const view = await render({
      kind,
      root: { multiple: true, defaultValue: [value, other], name: 'many' },
    })
    const entries = [...view.container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(entries.map((entry) => entry.name)).toEqual(['many', 'many'])
    expect(new Set(entries.map((entry) => entry.value))).toEqual(new Set([value, other]))
  })

  it('does not select while disabled or read-only, and still navigates when read-only', async () => {
    for (const state of [{ disabled: true }, { readOnly: true }]) {
      const onValueChange = vi.fn()
      const view = await render({ kind, root: { defaultValue: value, ...state }, onValueChange })
      await view.press(view.cell(other))
      expect(onValueChange).not.toHaveBeenCalled()
    }
    const view = await render({ kind, root: { defaultValue: value, readOnly: true } })
    const before = view.get('heading').textContent
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).not.toBe(before)
  })

  it('follows a controlled value, and shows it again when the parent keeps its own', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, controlled: true, value, onValueChange })
    await view.press(view.cell(other))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.get('value').textContent).toBe(other)
    expect(view.cell(other).getAttribute('aria-selected')).toBe('true')
    const kept = await render({ kind, controlled: true, keep: true, value, onValueChange })
    await kept.press(kept.cell(other))
    expect(onValueChange).toHaveBeenCalledTimes(2)
    expect(kept.cell(other).getAttribute('aria-selected')).toBe('false')
    expect(kept.cell(value as string).getAttribute('aria-selected')).toBe('true')
  })

  it('does not apply a change the handler canceled', async () => {
    const view = await render({
      kind,
      root: { defaultValue: value },
      onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
    })
    await view.press(view.cell(other))
    expect(view.cell(other).getAttribute('aria-selected')).toBe('false')
    expect(view.cell(value as string).getAttribute('aria-selected')).toBe('true')
  })

  it('reports the focused value through onHighlightChange, and null when focus leaves', async () => {
    const onHighlightChange = vi.fn()
    const view = await render({ kind, root: { defaultValue: value, onHighlightChange } })
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    tab.focus()
    await settle()
    expect(onHighlightChange).toHaveBeenLastCalledWith(value)
    tab.blur()
    await settle()
    expect(onHighlightChange).toHaveBeenLastCalledWith(null)
  })
})

describe.each(RANGES)('$name: ranges', ({ kind, value, other }) => {
  const [start, end] = [value.start, value.end]
  it('shows the committed range with its flags', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    expect(view.cell(start).hasAttribute('data-range-start')).toBe(true)
    expect(view.cell(end).hasAttribute('data-range-end')).toBe(true)
    expect(view.cell(start).hasAttribute('data-selected')).toBe(true)
    expect(view.cell(end).hasAttribute('data-selected')).toBe(true)
    expect(view.hidden().value).toBe(start)
    expect((view.hidden().nextElementSibling as HTMLInputElement).value).toBe(end)
  })

  it('sets the start on the first press and commits the ordered range on the second', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, onValueChange })
    await view.press(view.cell(other))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.status().textContent).not.toBe('')
    const target = view.inside().find((cell) => cell.dataset.value! < other)!
    await view.press(target)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual({ start: target.dataset.value, end: other })
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
  })

  it('previews the range while the pointer moves and clears it on leave', async () => {
    const view = await render({ kind })
    await view.press(view.cell(other))
    const target = view.inside().find((cell) => cell.dataset.value! > other)!
    await view.hover(target)
    expect(target.hasAttribute('data-preview')).toBe(true)
    expect(view.cell(other).hasAttribute('data-preview-start')).toBe(true)
    expect(target.hasAttribute('data-preview-end')).toBe(true)
    view.get('root').dispatchEvent(new Event('pointerleave'))
    await settle()
    expect(target.hasAttribute('data-preview')).toBe(false)
  })

  it('cancels a pending range with Escape', async () => {
    const onValueChange = vi.fn()
    const view = await render({ kind, onValueChange })
    await view.press(view.cell(other))
    const pending = view.status().textContent
    expect(pending).not.toBe('')
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    tab.focus()
    await view.key(tab, 'Escape')
    expect(view.status().textContent).not.toBe(pending)
    await view.hover(view.inside().find((cell) => cell.dataset.value! > other)!)
    expect(view.container.querySelector('[data-preview]')).toBeNull()
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('stops Escape at the Root while a range is pending, and lets it pass otherwise', async () => {
    const view = await render({ kind })
    const above = vi.fn()
    document.addEventListener('keydown', above)
    try {
      const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
      tab.focus()
      const idle = await view.key(tab, 'Escape')
      expect(idle.defaultPrevented).toBe(false)
      expect(above).toHaveBeenCalledTimes(1)
      await view.press(view.cell(other))
      const pending = await view.key(tab, 'Escape')
      expect(pending.defaultPrevented).toBe(true)
      expect(above).toHaveBeenCalledTimes(1)
    } finally {
      document.removeEventListener('keydown', above)
    }
  })

  it('submits the start and the end under name-start and name-end', async () => {
    const view = await render({ kind, root: { defaultValue: value, name: 'stay' } })
    expect(view.inputs().map((input) => [input.name, input.value])).toEqual([
      ['stay-start', start],
      ['stay-end', end],
    ])
  })
})

describe.each(DAYS)('$name: views', ({ kind }) => {
  it('cycles the views with the ViewTrigger, named by the heading and the next view', async () => {
    const view = await render({ kind, root: { defaultVisibleMonth: '2026-11' } })
    const trigger = view.get('view-trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('aria-label')).toBe('November 2026, choose month')
    expect(trigger.getAttribute('data-view')).toBe('day')
    expect(view.get('root').getAttribute('data-view')).toBe('day')
    await view.press(trigger)
    expect(view.get('root').getAttribute('data-view')).toBe('month')
    expect(view.container.querySelector('[data-testid="grid"]')).toBeNull()
    expect(view.get('month-grid').getAttribute('role')).toBe('grid')
    expect(view.get('month').textContent).toBe('Jan')
    await view.press(view.get('view-trigger'))
    expect(view.get('root').getAttribute('data-view')).toBe('year')
    expect(view.container.querySelector('[data-testid="month-grid"]')).toBeNull()
    expect(view.get('year-grid').getAttribute('role')).toBe('grid')
    await view.press(view.get('view-trigger'))
    expect(view.get('root').getAttribute('data-view')).toBe('day')
  })

  it('shows the finer view after a press on a month, and reports the view', async () => {
    const onViewChange = vi.fn()
    const view = await render({
      kind,
      root: { defaultVisibleMonth: '2026-11', onViewChange, defaultView: 'month' },
    })
    expect(view.get('root').getAttribute('data-view')).toBe('month')
    await view.press(view.cell('2026-05'))
    expect(onViewChange).toHaveBeenCalledWith('day', expect.objectContaining({ reason: 'pointer' }))
    expect(view.get('root').getAttribute('data-view')).toBe('day')
    expect(view.get('heading').textContent).toBe('May 2026')
  })

  it('follows a controlled view', async () => {
    const view = await render({ kind, root: { view: 'month' } })
    expect(view.get('root').getAttribute('data-view')).toBe('month')
    await view.press(view.get('view-trigger'))
    expect(view.get('root').getAttribute('data-view')).toBe('month')
  })

  it('disables the ViewTrigger with the calendar', async () => {
    const view = await render({ kind, root: { disabled: true } })
    expect(view.get('view-trigger').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('view-trigger').hasAttribute('data-disabled')).toBe(true)
    await view.press(view.get('view-trigger'))
    expect(view.get('root').getAttribute('data-view')).toBe('day')
  })
})

describe.each(MONTHS)('$name: months', ({ kind }) => {
  it('renders the months of a year in a grid and names the heading by the year', async () => {
    const view = await render({ kind, root: { defaultVisibleYear: '2026' } })
    expect(view.get('heading').textContent).toBe('2026')
    expect(view.get('month-grid').getAttribute('aria-labelledby')).toBe(view.get('heading').id)
    expect(view.cells()).toHaveLength(12)
    expect(view.container.querySelectorAll('tbody tr')).toHaveLength(3)
    expect(view.get('cell').getAttribute('data-value')).toBe('2026-01')
    expect(view.get('month').textContent).toBe('Jan')
    expect(view.get('cell').getAttribute('aria-label')).toBeTruthy()
    expect(view.cell('2026-11').hasAttribute('data-current')).toBe(true)
    expect(view.container.querySelector('[data-testid="year-grid"]')).toBeNull()
  })

  it('passes the year to the MonthGrid children', async () => {
    const view = await render({ kind, children: true, root: { defaultVisibleYear: '2026' } })
    expect(view.get('month-grid-data').textContent).toBe('2026|2026|3')
  })

  it('pages by years with the buttons and takes the columns option', async () => {
    const view = await render({ kind, root: { defaultVisibleYear: '2026', columns: 3 } })
    expect(view.container.querySelectorAll('tbody tr')).toHaveLength(4)
    await view.press(view.get('next'))
    expect(view.get('heading').textContent).toBe('2027')
    await view.press(view.get('prev'))
    await view.press(view.get('prev'))
    expect(view.get('heading').textContent).toBe('2025')
  })

  it('reports the visible year with its reason and keeps it when canceled', async () => {
    const onVisibleYearChange = vi.fn()
    const view = await render({ kind, root: { defaultVisibleYear: '2026', onVisibleYearChange } })
    await view.press(view.get('next'))
    expect(onVisibleYearChange.mock.calls[0][0]).toBe('2027')
    expect(onVisibleYearChange.mock.calls[0][1].reason).toBe('keyboard')
    const canceled = await render({
      kind,
      root: {
        defaultVisibleYear: '2026',
        onVisibleYearChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      },
    })
    await canceled.press(canceled.get('next'))
    expect(canceled.get('heading').textContent).toBe('2026')
  })

  it('shows the years with the ViewTrigger and the months of a pressed year', async () => {
    const view = await render({ kind, root: { defaultVisibleYear: '2026' } })
    expect(view.get('view-trigger').getAttribute('data-view')).toBe('month')
    await view.press(view.get('view-trigger'))
    expect(view.get('root').getAttribute('data-view')).toBe('year')
    expect(view.container.querySelector('[data-testid="month-grid"]')).toBeNull()
    expect(view.get('year-grid').getAttribute('role')).toBe('grid')
    await view.press(view.cell('2027'))
    expect(view.get('root').getAttribute('data-view')).toBe('month')
    expect(view.get('heading').textContent).toBe('2027')
  })

  it('marks disabled and unavailable months', async () => {
    const view = await render({
      kind,
      root: {
        defaultVisibleYear: '2026',
        isMonthDisabled: (month: string) => month === '2026-02',
        isMonthUnavailable: (month: string) => month === '2026-03',
      },
    })
    expect(view.cell('2026-02').hasAttribute('data-disabled')).toBe(true)
    expect(view.cell('2026-03').hasAttribute('data-unavailable')).toBe(true)
  })
})

describe.each(YEARS)('$name: years', ({ kind }) => {
  it('renders a page of years in a grid, with no ViewTrigger and no month grid', async () => {
    const view = await render({ kind, root: { defaultVisibleYear: '2026', yearsPerPage: 12 } })
    expect(view.get('year-grid').getAttribute('role')).toBe('grid')
    expect(view.get('year-grid').getAttribute('aria-labelledby')).toBe(view.get('heading').id)
    expect(view.cells()).toHaveLength(12)
    expect(view.get('cell').getAttribute('data-value')).toBe(view.get('year').textContent)
    expect(view.container.querySelector('[data-testid="view-trigger"]')).toBeNull()
    expect(view.get('root').getAttribute('data-view')).toBe('year')
    expect(view.cell('2026').hasAttribute('data-current')).toBe(true)
  })

  it('passes the page to the YearGrid children and pages by years', async () => {
    const view = await render({ kind, children: true, root: { defaultVisibleYear: '2026' } })
    const [first, last, label, rows] = view.get('year-grid-data').textContent!.split('|')
    expect(Number(last) - Number(first)).toBe(11)
    expect(label).toContain(first)
    expect(rows).toBe('3')
    await view.press(view.get('next'))
    expect(view.get('year-grid-data').textContent!.split('|')[0]).toBe(String(Number(last) + 1))
  })
})

describe.each(KINDS)('$name: parts', ({ kind, value, unit, range }) => {
  const periodPart = unit === 'month' ? 'month' : unit === 'year' ? 'year' : 'day'

  it('binds ref on the Root, the buttons, the heading, the grid, a cell and its content', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const refs = view.seen.refs
    expect(refs.root).toBe(view.get('root'))
    expect(refs.prev).toBe(view.get('prev'))
    expect(refs.next).toBe(view.get('next'))
    expect(refs.heading).toBe(view.get('heading'))
    expect(refs.cell).toBe(view.get('cell'))
    expect(refs[periodPart]).toBe(view.get(periodPart))
    if (unit === 'day') {
      expect(refs.grid).toBe(view.get('grid'))
      expect(refs.headerCell).toBe(view.get('header-cell'))
    }
    if (unit === 'month') expect(refs.monthGrid).toBe(view.get('month-grid'))
    if (unit === 'year') expect(refs.yearGrid).toBe(view.get('year-grid'))
  })

  it('passes the state to class and style functions', async () => {
    const view = await render({
      kind,
      root: {
        defaultValue: value,
        class: (state: any) => (state.empty ? 'empty' : 'filled'),
        style: (state: any) => ({ opacity: state.readOnly ? '0.5' : '1' }),
      },
      parts: {
        prev: { class: (state: any) => `disabled-${state.disabled}` },
        cell: { class: (state: any) => `selected-${state.selected}` },
        [periodPart]: { class: (state: any) => `today-${state.selected}` },
      },
    })
    expect(view.get('root').className).toBe('filled')
    expect(view.get('root').style.opacity).toBe('1')
    expect(view.get('prev').className).toBe('disabled-false')
    expect(view.get('cell').className).toMatch(/^selected-(true|false)$/)
    expect(view.get(periodPart).className).toMatch(/^today-(true|false)$/)
  })

  it('renders the Root through a render snippet with its props and state', async () => {
    const view = await render({ kind, renderPart: 'root', root: { defaultValue: value } })
    const root = view.get('root')
    expect(root.tagName).toBe('I')
    expect(root.getAttribute('data-rendered')).toBe(`${unit}-false`)
    expect(root.getAttribute('role')).toBe('group')
    expect(view.cells().length).toBeGreaterThan(0)
  })

  it('renders a Cell through a render snippet with its state', async () => {
    const view = await render({ kind, renderPart: 'cell', root: { defaultValue: value } })
    const cell = view.get('cell')
    expect(cell.getAttribute('data-rendered')).toMatch(/^(true|false)-(true|false)$/)
    expect(cell.getAttribute('role')).toBe('gridcell')
    expect(cell.getAttribute('data-value')).toBeTruthy()
  })

  it('renders the PrevButton and the Heading through render snippets', async () => {
    const prev = await render({ kind, renderPart: 'prev' })
    expect(prev.get('prev').tagName).toBe('A')
    expect(prev.get('prev').getAttribute('data-rendered')).toBe('false')
    expect(prev.get('prev').getAttribute('aria-label')).toBeTruthy()
    const heading = await render({ kind, renderPart: 'heading' })
    expect(heading.get('heading').tagName).toBe('H3')
    expect(heading.get('heading').getAttribute('aria-live')).toBe('polite')
  })

  it('replaces the text of the Heading and the content of the cell with children', async () => {
    const view = await render({
      kind,
      parts: { heading: { children: text('heading') }, [periodPart]: { children: text('inner') } },
    })
    expect(view.get('heading').textContent).toBe('heading')
    expect(view.get(periodPart).textContent).toBe('inner')
    expect(view.get(periodPart).querySelector('[data-custom]')).toBeTruthy()
  })

  it('passes attributes and handlers on, as onclick and as onClick', async () => {
    const onclick = vi.fn()
    const onClick = vi.fn()
    const view = await render({
      kind,
      root: { 'data-extra': 'x', onclick },
      parts: { next: { onClick }, cell: { 'data-mine': 'y' } },
    })
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    view.get('root').click()
    expect(onclick).toHaveBeenCalledTimes(1)
    await view.press(view.get('next'))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(view.get('cell').getAttribute('data-mine')).toBe('y')
  })

  it('keeps the author handlers of a Cell while it selects', async () => {
    const onclick = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({ kind, parts: { cell: { onclick } }, onValueChange })
    await view.press(view.get('cell'))
    expect(onclick).toHaveBeenCalledTimes(1)
    if (range) {
      expect(onValueChange).not.toHaveBeenCalled()
      await view.press(view.inside().at(-1)!)
    }
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBeTruthy()
  })

  it('takes the author id and keeps the heading and the grid named together', async () => {
    const view = await render({ kind, root: { id: 'mine' } })
    expect(view.get('root').id).toBe('mine')
    const grid = view.container.querySelector('table[role="grid"]')!
    expect(grid.getAttribute('aria-labelledby')).toBe(view.get('heading').id)
    const own = await render({ kind, parts: { heading: { id: 'own-heading' } } })
    expect(own.get('heading').id).toBe('own-heading')
  })

  it('throws a part rendered outside a Root, naming the Roots it needs', async () => {
    for (const orphan of ['prev', 'heading', 'cell']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(CalendarAuditFixture, {
          target: container,
          props: { kind, variant: 'orphan', parts: { orphan } },
        }),
      ).toThrow(/CalendarRootContext is missing/)
      errors.splice(0)
    }
  })

  it('throws a Cell and a Day that are not placed in a grid and a cell', async () => {
    for (const bare of ['cell', 'day']) {
      if (bare === 'day' && unit !== 'day') continue
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(CalendarAuditFixture, {
          target: container,
          props: { kind, variant: 'bare-cell', parts: { bare } },
        }),
      ).toThrow(/CalendarGridContext is missing|CalendarCellContext is missing/)
      errors.splice(0)
    }
  })
})

describe.each(KINDS)('$name: development warnings', ({ kind, unit, value }) => {
  it('warns once when the group has no accessible name', async () => {
    await render({ kind, named: false })
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages).toHaveLength(1)
    expect(messages[0]).toContain('accessible name')
  })

  it('names the group by the author aria-labelledby with no warning', async () => {
    const view = await render({
      kind,
      named: false,
      root: { 'aria-labelledby': 'external', defaultValue: value },
    })
    expect(view.get('root').getAttribute('aria-labelledby')).toBe('external')
    expect(errors.splice(0)).toEqual([])
  })

  it('warns about a value without onValueChange for a month and a year only', async () => {
    const view = await render({ kind, root: { value } })
    expect(view.get('root')).toBeTruthy()
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    if (unit === 'day') {
      expect(messages).toEqual([])
    } else {
      expect(messages).toHaveLength(1)
      expect(messages[0]).toContain('onValueChange')
    }
  })

  it('does not warn about a value without onValueChange when read-only', async () => {
    await render({ kind, root: { value, readOnly: true } })
    expect(errors.splice(0)).toEqual([])
  })
})

describe.each(YEARS)('$name: parts of another unit', ({ kind, name }) => {
  it('renders nothing for a ViewTrigger and a MonthGrid placed in it, and warns once for each', async () => {
    const view = await render({ kind, variant: 'foreign' })
    expect(view.container.querySelector('[data-testid="foreign-trigger"]')).toBeNull()
    expect(view.container.querySelector('[data-testid="foreign-grid"]')).toBeNull()
    const messages = errors.splice(0).map((args) => String(args[0] ?? args))
    expect(messages).toHaveLength(2)
    expect(
      messages.filter((message) => message.includes(`A ViewTrigger is inside a ${name}`)),
    ).toHaveLength(1)
    expect(
      messages.filter((message) => message.includes(`A MonthGrid is inside a ${name}`)),
    ).toHaveLength(1)
  })
})

describe.each(KINDS)('$name: the Field', ({ kind, unit, value, other }) => {
  it('names the Root by the Field label and describes it', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const root = view.get('root')
    expect(root.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(root.getAttribute('aria-describedby')).toContain(view.get('description').id)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(view.hidden().name).toMatch(/^d(-start)?$/)
    expect(errors.splice(0)).toEqual([])
  })

  it('writes data-filled from the Field only, not from the value outside a Field', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    const root = view.get('root')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-filled')).toBe(false)
  })

  it('writes dirty and filled from the value and touched and focused from focus', async () => {
    const view = await render({ kind, variant: 'field', root: { defaultValue: value } })
    const root = view.get('root')
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    tab.focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    expect(root.hasAttribute('data-touched')).toBe(false)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
    if (typeof value === 'string') {
      await view.press(view.cell(other))
      expect(root.hasAttribute('data-dirty')).toBe(true)
    }
  })

  it('submits the value under the Field name in a Form, and resets it', async () => {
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
    expect(values.d).toBeTruthy()
    if (typeof value === 'string' && unit !== 'day') {
      await view.press(view.cell(other))
      expect(view.cell(other).getAttribute('aria-selected')).toBe('true')
      ;(view.get('reset') as HTMLButtonElement).click()
      await settle()
      expect(view.cell(value).getAttribute('aria-selected')).toBe('true')
      expect(view.cell(other).getAttribute('aria-selected')).toBe('false')
    }
  })

  it('validates a required empty calendar on submit', async () => {
    const view = await render({ kind, variant: 'field', root: { required: true } })
    expect(view.hidden().required).toBe(true)
    expect(view.hidden().validity.valueMissing).toBe(true)
  })
})

describe.each(KINDS)('$name: inputRef', ({ kind, value }) => {
  it('sets inputRef to the hidden input, as an object and as a callback', async () => {
    const ref = new InputRef()
    const view = await render({ kind, root: { defaultValue: value, inputRef: ref } })
    expect(ref.current).toBe(view.hidden())
    const callback = vi.fn()
    const again = await render({ kind, root: { defaultValue: value, inputRef: callback } })
    expect(callback).toHaveBeenCalledWith(again.hidden())
  })

  it('moves focus to the tab stop when the hidden input is focused', async () => {
    const view = await render({ kind, root: { defaultValue: value } })
    view.hidden().focus()
    await settle()
    const tab = view.cells().find((cell) => cell.getAttribute('tabindex') === '0')!
    expect(document.activeElement).toBe(tab)
  })

  it('writes the min and max of a month and a year onto the hidden input', async () => {
    const view = await render({
      kind,
      root: { defaultValue: value, min: '2020-01-01', max: '2030-12-31' },
    })
    const input = view.hidden()
    if (input.type === 'month') {
      expect(input.min).toBe('2020-01')
      expect(input.max).toBe('2030-12')
    } else if (input.type === 'number') {
      expect(input.min).toBe('2020')
      expect(input.max).toBe('2030')
      expect(input.step).toBe('1')
    }
  })
})
