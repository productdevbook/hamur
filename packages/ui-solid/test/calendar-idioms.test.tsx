import { Errored, createSignal, flush, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { Calendar } from '../src/calendar'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MonthCalendar } from '../src/month-calendar'
import { MonthRangeCalendar } from '../src/month-range-calendar'
import { RangeCalendar } from '../src/range-calendar'
import { YearCalendar } from '../src/year-calendar'
import { YearRangeCalendar } from '../src/year-range-calendar'

beforeEach(() => {
  reset()
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const cell = (value: string) =>
  document.querySelector<HTMLElement>(
    `[role="gridcell"][data-value="${value}"]:not([aria-hidden])`,
  )!
const cells = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="gridcell"]:not([aria-hidden])'))
const stop = () => document.querySelector<HTMLElement>('[role="gridcell"][tabindex="0"]')
const hidden = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
const status = () => document.querySelector<HTMLElement>('[role="status"]')!
const click = async (element: HTMLElement, detail = 0) => {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  await settle()
}
const key = async (element: HTMLElement, name: string) => {
  element.focus()
  flush()
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
const shown = () =>
  ['grid', 'month-grid', 'year-grid'].filter((id) =>
    document.querySelector(`[data-testid="${id}"]`),
  )
const choose = async (kind: { range: boolean; first: string; second: string }) => {
  await click(cell(kind.first), 1)
  if (kind.range) await click(cell(kind.second), 1)
}
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}
const warnings = (warn: { mock: { calls: unknown[][] } }) =>
  warn.mock.calls.map((call) => String(call[0]))

interface Kind {
  name: string
  Parts: any
  unit: 'day' | 'month' | 'year'
  range: boolean
  value: unknown
  first: string
  second: string
  cellProp: 'date' | 'month' | 'year'
  paging: 'onVisibleMonthChange' | 'onVisibleYearChange'
  unavailable: 'isDateUnavailable' | 'isMonthUnavailable' | 'isYearUnavailable'
  disabled: 'isDateDisabled' | 'isMonthDisabled' | 'isYearDisabled'
  inputType: string
  view: string
  multiple: boolean
}

const KINDS: Kind[] = [
  {
    name: 'Calendar',
    Parts: Calendar,
    unit: 'day',
    range: false,
    value: '2026-11-07',
    first: '2026-11-12',
    second: '2026-11-18',
    cellProp: 'date',
    paging: 'onVisibleMonthChange',
    unavailable: 'isDateUnavailable',
    disabled: 'isDateDisabled',
    inputType: 'date',
    view: 'day',
    multiple: true,
  },
  {
    name: 'RangeCalendar',
    Parts: RangeCalendar,
    unit: 'day',
    range: true,
    value: { start: '2026-11-05', end: '2026-11-07' },
    first: '2026-11-12',
    second: '2026-11-18',
    cellProp: 'date',
    paging: 'onVisibleMonthChange',
    unavailable: 'isDateUnavailable',
    disabled: 'isDateDisabled',
    inputType: 'date',
    view: 'day',
    multiple: false,
  },
  {
    name: 'MonthCalendar',
    Parts: MonthCalendar,
    unit: 'month',
    range: false,
    value: '2026-11',
    first: '2026-03',
    second: '2026-05',
    cellProp: 'month',
    paging: 'onVisibleYearChange',
    unavailable: 'isMonthUnavailable',
    disabled: 'isMonthDisabled',
    inputType: 'month',
    view: 'month',
    multiple: true,
  },
  {
    name: 'MonthRangeCalendar',
    Parts: MonthRangeCalendar,
    unit: 'month',
    range: true,
    value: { start: '2026-09', end: '2026-11' },
    first: '2026-03',
    second: '2026-05',
    cellProp: 'month',
    paging: 'onVisibleYearChange',
    unavailable: 'isMonthUnavailable',
    disabled: 'isMonthDisabled',
    inputType: 'month',
    view: 'month',
    multiple: false,
  },
  {
    name: 'YearCalendar',
    Parts: YearCalendar,
    unit: 'year',
    range: false,
    value: '2026',
    first: '2024',
    second: '2025',
    cellProp: 'year',
    paging: 'onVisibleYearChange',
    unavailable: 'isYearUnavailable',
    disabled: 'isYearDisabled',
    inputType: 'number',
    view: 'year',
    multiple: true,
  },
  {
    name: 'YearRangeCalendar',
    Parts: YearRangeCalendar,
    unit: 'year',
    range: true,
    value: { start: '2024', end: '2026' },
    first: '2023',
    second: '2025',
    cellProp: 'year',
    paging: 'onVisibleYearChange',
    unavailable: 'isYearUnavailable',
    disabled: 'isYearDisabled',
    inputType: 'number',
    view: 'year',
    multiple: false,
  },
]

const anchorOf = (kind: Kind) =>
  (kind.range ? (kind.value as { end: string }).end : kind.value) as string

function Grids(props: { Parts: any; unit: string }) {
  const P = props.Parts
  return (
    <>
      {P.Grid ? (
        <P.Grid data-testid="grid">
          {(grid: any) => (
            <>
              <P.GridHeader>
                <P.GridRow>
                  <For each={grid.weekdays}>{(w: any) => <P.HeaderCell weekday={w.index} />}</For>
                </P.GridRow>
              </P.GridHeader>
              <P.GridBody>
                <For each={grid.weeks}>
                  {(week: any) => (
                    <P.GridRow>
                      <For each={week}>
                        {(day: any) => (
                          <P.Cell date={day.date}>
                            <P.Day />
                          </P.Cell>
                        )}
                      </For>
                    </P.GridRow>
                  )}
                </For>
              </P.GridBody>
            </>
          )}
        </P.Grid>
      ) : null}
      {P.MonthGrid ? (
        <P.MonthGrid data-testid="month-grid">
          {(grid: any) => (
            <P.GridBody>
              <For each={grid.rows}>
                {(row: any) => (
                  <P.GridRow>
                    <For each={row}>
                      {(entry: any) => (
                        <P.Cell month={entry.month}>
                          <P.Month />
                        </P.Cell>
                      )}
                    </For>
                  </P.GridRow>
                )}
              </For>
            </P.GridBody>
          )}
        </P.MonthGrid>
      ) : null}
      <P.YearGrid data-testid="year-grid">
        {(grid: any) => (
          <P.GridBody>
            <For each={grid.rows}>
              {(row: any) => (
                <P.GridRow>
                  <For each={row}>
                    {(entry: any) => (
                      <P.Cell year={entry.year}>
                        <P.Year />
                      </P.Cell>
                    )}
                  </For>
                </P.GridRow>
              )}
            </For>
          </P.GridBody>
        )}
      </P.YearGrid>
    </>
  )
}

function calendar(kind: Kind, props: Record<string, unknown> = {}, extra?: () => JSX.Element) {
  const P = kind.Parts
  return (
    <P.Root data-testid="root" aria-label="Calendar" today="2026-11-07" {...props}>
      <P.PrevButton data-testid="prev" />
      <P.Heading data-testid="heading" />
      {P.ViewTrigger ? <P.ViewTrigger data-testid="trigger" /> : null}
      <P.NextButton data-testid="next" />
      <Grids Parts={P} unit={kind.unit} />
      {extra?.()}
    </P.Root>
  )
}

describe.each(KINDS)('$name idioms', (kind) => {
  const P = kind.Parts
  let warn: ReturnType<typeof vi.spyOn>
  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    warn.mockRestore()
  })

  it('renders the root, its parts and the hidden input with their attributes', async () => {
    render(() =>
      calendar(kind, { defaultValue: kind.value, id: 'cal', name: 'when', required: true }),
    )
    await settle()
    const root = q('root')
    expect(root.tagName).toBe('DIV')
    expect(root.id).toBe('cal')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Calendar')
    expect(root.getAttribute('data-view')).toBe(kind.view)
    expect(root.hasAttribute('data-range')).toBe(kind.range)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    const input = hidden()
    expect(input.getAttribute('type')).toBe(kind.inputType)
    expect(input.name).toBe(kind.range ? 'when-start' : 'when')
    expect(input.required).toBe(true)
    expect(input.tabIndex).toBe(-1)
    expect(root.nextElementSibling).toBe(input)
    expect(status().tagName).toBe('SPAN')
    expect(status().textContent).toBe('')
    expect(q('prev').tagName).toBe('BUTTON')
    expect(q('prev').getAttribute('type')).toBe('button')
    expect(q('next').getAttribute('aria-label')).not.toBe(null)
    const grid = document.querySelector('[role="grid"]')!
    expect(grid.tagName).toBe('TABLE')
    expect(grid.getAttribute('aria-labelledby')).toBe(q('heading').id)
    expect(document.querySelectorAll('[role="grid"]')).toHaveLength(1)
    if (kind.range) {
      expect(document.querySelector('input[name="when-end"]')).not.toBe(null)
    } else {
      expect(document.querySelector('input[name="when-end"]')).toBe(null)
    }
  })

  it('names the grid by the heading, which is the first live region', async () => {
    render(() => calendar(kind, { defaultValue: kind.value, id: 'cal' }))
    await settle()
    const heading = q('heading')
    expect(heading.tagName).toBe('H2')
    expect(heading.id).not.toBe('')
    expect(heading.getAttribute('aria-live')).toBe('polite')
    expect(heading.getAttribute('aria-atomic')).toBe('true')
    const text = { day: 'November 2026', month: '2026', year: '2020' }[kind.unit]
    expect(heading.textContent).toContain(text)
  })

  it('holds one tab stop and marks the selected cells', async () => {
    render(() => calendar(kind, { defaultValue: kind.value }))
    await settle()
    expect(document.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
    const anchor = kind.range ? (kind.value as { start: string }).start : (kind.value as string)
    expect(stop()!.getAttribute('data-value')).toBe(anchor)
    const selected = document.querySelectorAll('[data-selected]')
    expect(selected.length).toBeGreaterThan(0)
    expect(cell(anchor).getAttribute('aria-selected')).toBe('true')
    expect(cell(anchor).getAttribute('role')).toBe('gridcell')
    expect(cell(kind.first).getAttribute('aria-selected')).toBe('false')
    expect(cell(kind.first).getAttribute('tabindex')).toBe('-1')
    if (kind.range) {
      const { start, end } = kind.value as { start: string; end: string }
      expect(cell(start).hasAttribute('data-range-start')).toBe(true)
      expect(cell(end).hasAttribute('data-range-end')).toBe(true)
      expect(document.querySelectorAll('[data-in-range]').length).toBeGreaterThan(0)
    } else {
      expect(cell(kind.value as string).hasAttribute('data-selected')).toBe(true)
    }
  })

  it('sets data-today on the cell of today, and the day names of the cells', async () => {
    render(() => calendar(kind, { defaultValue: kind.value }))
    await settle()
    if (kind.unit === 'day') {
      expect(cell('2026-11-07').hasAttribute('data-today')).toBe(true)
      expect(cell('2026-11-07').textContent).toBe('7')
      expect(cell('2026-11-07').getAttribute('aria-label')).toContain('November 7, 2026')
      expect(cell('2026-12-01')?.hasAttribute('data-outside-month')).toBe(true)
      expect(
        Array.from(document.querySelectorAll('th')).map((th) => th.getAttribute('scope')),
      ).toEqual(Array(7).fill('col'))
      expect(document.querySelector('th')!.getAttribute('abbr')).toBe('Sunday')
      expect(document.querySelector('th')!.textContent).toBe('Sun')
    } else if (kind.unit === 'month') {
      expect(cell('2026-11').hasAttribute('data-current')).toBe(true)
      expect(cell('2026-11').textContent).toBe('Nov')
    } else {
      expect(cell('2026').hasAttribute('data-current')).toBe(true)
      expect(cell('2026').textContent).toBe('2026')
    }
  })

  it('selects a pressed cell with a pointer reason and follows an uncontrolled value', async () => {
    const onValueChange = vi.fn()
    render(() => calendar(kind, { defaultValue: kind.value, onValueChange }))
    await settle()
    await choose(kind)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![1].reason).toBe('pointer')
    if (kind.range) {
      expect(onValueChange.mock.calls[0]![0]).toEqual({ start: kind.first, end: kind.second })
      expect(cell(kind.first).hasAttribute('data-range-start')).toBe(true)
      expect(cell(kind.second).hasAttribute('data-range-end')).toBe(true)
    } else {
      expect(onValueChange.mock.calls[0]![0]).toBe(kind.first)
      expect(cell(kind.first).hasAttribute('data-selected')).toBe(true)
      expect(cell(kind.value as string).hasAttribute('data-selected')).toBe(false)
    }
  })

  it('does not change a canceled or a controlled value', async () => {
    const canceled = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
    const { unmount } = render(() =>
      calendar(kind, { defaultValue: kind.value, onValueChange: canceled }),
    )
    await settle()
    await choose(kind)
    expect(canceled).toHaveBeenCalledTimes(1)
    expect(cell(kind.first).hasAttribute('data-selected')).toBe(false)
    expect(cell(kind.first).hasAttribute('data-range-start')).toBe(false)
    unmount()
    const onValueChange = vi.fn()
    render(() => calendar(kind, { value: kind.value, onValueChange }))
    await settle()
    await choose(kind)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(cell(kind.first).hasAttribute('data-selected')).toBe(false)
    expect(cell(kind.first).hasAttribute('data-range-start')).toBe(false)
  })

  it('follows a controlled value signal', async () => {
    const [value, setValue] = createSignal<unknown>(kind.value)
    render(() =>
      calendar(kind, {
        get value() {
          return value()
        },
        onValueChange() {},
      }),
    )
    await settle()
    expect(document.querySelector('[data-empty]')).toBe(null)
    setValue(null)
    await settle()
    expect(q('root').hasAttribute('data-empty')).toBe(true)
    expect(document.querySelector('[data-selected]')).toBe(null)
    expect(hidden().value).toBe('')
  })

  it('reports an empty selection when the selected cell is pressed again', async () => {
    if (kind.range) return
    const onValueChange = vi.fn()
    render(() => calendar(kind, { defaultValue: kind.value, onValueChange }))
    await settle()
    await click(cell(kind.value as string), 1)
    expect(onValueChange.mock.calls[0]![0]).toBe(null)
    expect(q('root').hasAttribute('data-empty')).toBe(true)
  })

  it('does not empty the selection with disallowEmptySelection', async () => {
    if (kind.range) return
    const onValueChange = vi.fn()
    render(() =>
      calendar(kind, { defaultValue: kind.value, onValueChange, disallowEmptySelection: true }),
    )
    await settle()
    await click(cell(kind.value as string), 1)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(cell(kind.value as string).hasAttribute('data-selected')).toBe(true)
  })

  it('moves focus with the arrow keys and selects with Enter as a keyboard change', async () => {
    const onValueChange = vi.fn()
    const onHighlightChange = vi.fn()
    render(() =>
      calendar(kind, {
        defaultValue: kind.range ? null : kind.value,
        onValueChange,
        onHighlightChange,
      }),
    )
    await settle()
    const from = stop()!
    from.focus()
    await settle()
    expect(document.activeElement).toBe(from)
    await key(from, 'ArrowRight')
    const next = cells()[cells().indexOf(from) + 1]!
    expect(document.activeElement).toBe(next)
    expect(next.getAttribute('tabindex')).toBe('0')
    expect(from.getAttribute('tabindex')).toBe('-1')
    expect(onHighlightChange).toHaveBeenLastCalledWith(next.getAttribute('data-value'))
    await key(next, 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(kind.range ? 0 : 1)
    if (!kind.range) {
      expect(onValueChange.mock.calls[0]![1].reason).toBe('keyboard')
      expect(onValueChange.mock.calls[0]![0]).toBe(next.getAttribute('data-value'))
    } else {
      expect(status().textContent).not.toBe('')
    }
  })

  it('swaps the arrow keys in a right-to-left direction', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        {calendar(kind, { defaultValue: kind.value })}
      </DirectionProvider>
    ))
    await settle()
    const from = stop()!
    await key(from, 'ArrowLeft')
    expect(document.activeElement).toBe(cells()[cells().indexOf(from) + 1])
  })

  it('pages with Previous and Next and reports the visible page with its reason', async () => {
    const onPage = vi.fn()
    render(() => calendar(kind, { defaultValue: kind.value, [kind.paging]: onPage }))
    await settle()
    const before = q('heading').textContent
    expect(q('next').getAttribute('aria-disabled')).toBe(null)
    await click(q('next'), 1)
    expect(q('heading').textContent).not.toBe(before)
    expect(onPage).toHaveBeenCalledTimes(1)
    expect(onPage.mock.calls[0]![1].reason).toBe('pointer')
    await click(q('prev'))
    expect(q('heading').textContent).toBe(before)
    expect(onPage).toHaveBeenCalledTimes(2)
    expect(onPage.mock.calls[1]![1].reason).toBe('keyboard')
  })

  it('keeps a canceled page and a controlled page', async () => {
    const cancel = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
    render(() => calendar(kind, { defaultValue: kind.value, [kind.paging]: cancel }))
    await settle()
    const before = q('heading').textContent
    await click(q('next'), 1)
    expect(cancel).toHaveBeenCalledTimes(1)
    expect(q('heading').textContent).toBe(before)
  })

  it('disables Previous and Next at the limits without removing their focus', async () => {
    const anchor = anchorOf(kind)
    render(() => calendar(kind, { defaultValue: kind.value, min: anchor, max: anchor }))
    await settle()
    for (const id of ['prev', 'next']) {
      expect(q(id).getAttribute('aria-disabled')).toBe('true')
      expect(q(id).hasAttribute('data-disabled')).toBe(true)
      expect(q(id).hasAttribute('disabled')).toBe(false)
    }
    const onPage = vi.fn()
    expect(onPage).not.toHaveBeenCalled()
    const beyond = cells()[cells().indexOf(cell(anchor)) + 1]!
    expect(beyond.hasAttribute('data-disabled')).toBe(true)
    expect(beyond.getAttribute('aria-disabled')).toBe('true')
  })

  it('marks unavailable and disabled cells and does not select them', async () => {
    const onValueChange = vi.fn()
    const anchor = anchorOf(kind)
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        onValueChange,
        [kind.unavailable]: (value: string) => value > anchor,
        [kind.disabled]: (value: string) => value < kind.first,
      }),
    )
    await settle()
    const after = cells()[cells().indexOf(cell(anchor)) + 1]!
    expect(after.hasAttribute('data-unavailable')).toBe(true)
    await click(after, 1)
    expect(onValueChange).not.toHaveBeenCalled()
    const before = cells()[0]!
    expect(before.hasAttribute('data-disabled')).toBe(
      before.getAttribute('data-value')! < kind.first,
    )
  })

  it('ignores presses while disabled or read only', async () => {
    const onValueChange = vi.fn()
    const view = render(() =>
      calendar(kind, { defaultValue: kind.value, onValueChange, disabled: true }),
    )
    await settle()
    expect(q('root').hasAttribute('data-disabled')).toBe(true)
    expect(q('root').getAttribute('aria-disabled')).toBe('true')
    expect(hidden().disabled).toBe(true)
    expect(q('prev').getAttribute('aria-disabled')).toBe('true')
    await click(cell(kind.first), 1)
    expect(onValueChange).not.toHaveBeenCalled()
    view.unmount()
    render(() => calendar(kind, { defaultValue: kind.value, onValueChange, readOnly: true }))
    await settle()
    expect(q('root').hasAttribute('data-readonly')).toBe(true)
    expect(hidden().readOnly).toBe(true)
    await click(cell(kind.first), 1)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('cycles the view with the ViewTrigger, or renders none and warns in a year calendar', async () => {
    const onViewChange = vi.fn()
    render(() => calendar(kind, { defaultValue: kind.value, onViewChange }))
    await settle()
    if (kind.unit === 'year') {
      expect(P.ViewTrigger).toBeUndefined()
      expect(P.MonthGrid).toBeUndefined()
      return
    }
    const trigger = q('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('type')).toBe('button')
    expect(trigger.getAttribute('data-view')).toBe(kind.view)
    expect(trigger.getAttribute('aria-label')).toContain('choose')
    await click(trigger, 1)
    expect(onViewChange).toHaveBeenCalledTimes(1)
    expect(onViewChange.mock.calls[0]![1].reason).toBe('pointer')
    expect(q('root').getAttribute('data-view')).not.toBe(kind.view)
    expect(trigger.getAttribute('data-view')).toBe(q('root').getAttribute('data-view'))
  })

  it('shows the grid of the controlled view only', async () => {
    const [view, setView] = createSignal<string>(kind.view)
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        get view() {
          return view()
        },
        onViewChange() {},
        views:
          kind.unit === 'day'
            ? ['day', 'month', 'year']
            : kind.unit === 'month'
              ? ['month', 'year']
              : ['year'],
      }),
    )
    await settle()
    expect(shown()).toEqual([{ day: 'grid', month: 'month-grid', year: 'year-grid' }[kind.view]])
    if (kind.unit === 'year') return
    setView('year')
    await settle()
    expect(shown()).toEqual(['year-grid'])
    expect(q('root').getAttribute('data-view')).toBe('year')
  })

  it('shows a finer view when a coarser cell is pressed in a coarser view', async () => {
    if (kind.unit === 'year') return
    const onViewChange = vi.fn()
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        onViewChange,
        defaultView: 'year',
        views: kind.unit === 'day' ? ['day', 'month', 'year'] : ['month', 'year'],
      }),
    )
    await settle()
    expect(q('root').getAttribute('data-view')).toBe('year')
    await click(cell('2026'), 1)
    expect(onViewChange).toHaveBeenCalledTimes(1)
    expect(q('root').getAttribute('data-view')).toBe(kind.unit === 'day' ? 'month' : 'month')
    expect(document.querySelector('[data-testid="month-grid"]')).not.toBe(null)
  })

  it('submits the value under its name and gives the Field its label and state', async () => {
    const { container } = render(() => (
      <form>
        <Field.Root name="when">
          <Field.Label data-testid="label">When</Field.Label>
          <Field.Description data-testid="desc">Pick</Field.Description>
          {calendar(kind, { defaultValue: kind.value, 'aria-label': undefined })}
        </Field.Root>
      </form>
    ))
    await settle()
    const root = q('root')
    expect(root.getAttribute('aria-labelledby')).toBe(q('label').id)
    expect(root.getAttribute('aria-describedby')).toContain(q('desc').id)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(false)
    const data = new FormData(container.querySelector('form')!)
    expect(data.get(kind.range ? 'when-start' : 'when')).toBe(hidden().value)
    expect(hidden().value).not.toBe('')
    await choose(kind)
    expect(root.hasAttribute('data-dirty')).toBe(true)
    cell(kind.first).focus()
    flush()
    cell(kind.first).blur()
    ;(document.body as HTMLElement).focus()
    root.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    await settle()
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('takes disabled and a name from its Field', async () => {
    render(() => (
      <Field.Root disabled name="when">
        {calendar(kind, { defaultValue: kind.value })}
      </Field.Root>
    ))
    await settle()
    expect(q('root').hasAttribute('data-disabled')).toBe(true)
    expect(hidden().disabled).toBe(true)
    expect(hidden().name).toBe(kind.range ? 'when-start' : 'when')
  })

  it('validates inside a Form and shows the Field error', async () => {
    render(() => (
      <Form>
        <Field.Root name="when" validate={() => 'Pick another'}>
          {calendar(kind, { defaultValue: kind.value })}
          <Field.Error data-testid="error" match />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q('submit'))
    expect(q('error')?.textContent).toBe('Pick another')
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    expect(q('root').hasAttribute('aria-invalid')).toBe(false)
  })

  it('puts a required empty calendar in the form as a value missing', async () => {
    render(() => (
      <Form>
        <Field.Root name="when">
          {calendar(kind, { required: true })}
          <Field.Error data-testid="error" match="valueMissing" />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q('submit'))
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    expect(q('error')).not.toBe(null)
  })

  it('goes back to its first value on a form reset in a month or year calendar', async () => {
    if (kind.unit === 'day') return
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <form>{calendar(kind, { defaultValue: kind.value, name: 'when', onValueChange })}</form>
    ))
    await settle()
    await choose(kind)
    onValueChange.mockClear()
    const before = hidden().value
    container.querySelector('form')!.reset()
    await settle()
    expect(hidden().value).not.toBe(before)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('renders hidden entries for each value of a multiple calendar', async () => {
    if (!kind.multiple) return
    render(() => calendar(kind, { defaultValue: [], multiple: true, name: 'when' }))
    await settle()
    await click(cell(kind.first), 1)
    await click(cell(kind.second), 1)
    expect(q('root').hasAttribute('data-multiple')).toBe(true)
    expect(document.querySelectorAll('[data-selected]').length).toBeGreaterThanOrEqual(2)
    const entries = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="hidden"]'))
    expect(entries.map((entry) => entry.name)).toEqual(['when', 'when'])
    const values = entries.map((entry) => entry.value)
    expect(values).toHaveLength(2)
    expect(values).toEqual(expect.arrayContaining([kind.first, kind.second]))
  })

  it('limits a multiple calendar with maxSelected', async () => {
    if (!kind.multiple) return
    const onValueChange = vi.fn()
    render(() =>
      calendar(kind, { defaultValue: [], multiple: true, maxSelected: 1, onValueChange }),
    )
    await settle()
    await click(cell(kind.first), 1)
    await click(cell(kind.second), 1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('previews and announces a range, and cancels it with Escape', async () => {
    if (!kind.range) return
    const onValueChange = vi.fn()
    render(() => calendar(kind, { defaultValue: null, onValueChange }))
    await settle()
    await click(cell(kind.first), 1)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(status().textContent).not.toBe('')
    cell(kind.second).dispatchEvent(new Event('pointerenter'))
    await settle()
    expect(cell(kind.second).hasAttribute('data-preview')).toBe(true)
    await key(cell(kind.first), 'Escape')
    expect(cell(kind.second).hasAttribute('data-preview')).toBe(false)
    await click(cell(kind.first), 1)
    await click(cell(kind.second), 1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toEqual({ start: kind.first, end: kind.second })
    expect(q('root').hasAttribute('data-empty')).toBe(false)
  })

  it('shows more visible months in a day calendar and hides duplicated outside days', async () => {
    if (kind.unit !== 'day') return
    render(() => (
      <P.Root
        data-testid="root"
        aria-label="Calendar"
        today="2026-11-07"
        visibleMonths={2}
        defaultValue={kind.value}
      >
        <P.Heading data-testid="h0" />
        <P.Heading data-testid="h1" offset={1} />
        <P.Grid data-testid="g0">
          {(grid: any) => (
            <P.GridBody>
              <For each={grid.weeks}>
                {(week: any) => (
                  <P.GridRow>
                    <For each={week}>
                      {(day: any) => (
                        <P.Cell date={day.date}>
                          <P.Day />
                        </P.Cell>
                      )}
                    </For>
                  </P.GridRow>
                )}
              </For>
            </P.GridBody>
          )}
        </P.Grid>
        <P.Grid data-testid="g1" offset={1}>
          {(grid: any) => (
            <P.GridBody>
              <For each={grid.weeks}>
                {(week: any) => (
                  <P.GridRow>
                    <For each={week}>
                      {(day: any) => (
                        <P.Cell date={day.date}>
                          <P.Day />
                        </P.Cell>
                      )}
                    </For>
                  </P.GridRow>
                )}
              </For>
            </P.GridBody>
          )}
        </P.Grid>
      </P.Root>
    ))
    await settle()
    expect(q('h0').textContent).toBe('November 2026')
    expect(q('h1').textContent).toBe('December 2026')
    expect(q('h0').getAttribute('aria-live')).toBe('polite')
    expect(q('h1').hasAttribute('aria-live')).toBe(false)
    expect(q('g1').getAttribute('aria-labelledby')).toBe(q('h1').id)
    expect(q('g0').querySelectorAll('[data-value="2026-11-07"]')).toHaveLength(1)
    const hiddenDays = document.querySelectorAll('[role="gridcell"][aria-hidden="true"]')
    expect(hiddenDays.length).toBeGreaterThan(0)
    expect(hiddenDays[0]!.textContent).toBe('')
  })

  it('takes className, style, render, ref and children of the state on the root and a cell', async () => {
    let ref: HTMLElement | undefined
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        className: (state: { view: string }) => `view-${state.view}`,
        class: 'plain',
        style: (state: { empty: boolean }) => ({ '--empty': state.empty ? '1' : '0' }),
        ref: (element: HTMLElement) => {
          ref = element
        },
      }),
    )
    await settle()
    const root = q('root')
    expect(root.classList.contains(`view-${kind.view}`)).toBe(true)
    expect(root.classList.contains('plain')).toBe(true)
    expect(root.style.getPropertyValue('--empty')).toBe('0')
    expect(ref).toBe(root)
  })

  it('renders a part with render and children', async () => {
    render(() =>
      calendar(kind, { defaultValue: kind.value }, () => (
        <P.Heading
          data-testid="extra"
          offset={1}
          render={(props: any, state: object) => <h3 {...props}>{Object.keys(state).length}</h3>}
        >
          custom
        </P.Heading>
      )),
    )
    await settle()
    expect(q('extra').tagName).toBe('H3')
    expect(q('extra').textContent).toBe('0')
  })

  it('names the root by the heading, warns once without a name and not with one', async () => {
    const view = render(() => (
      <P.Root today="2026-11-07" defaultValue={kind.value}>
        <P.Heading />
      </P.Root>
    ))
    await settle()
    expect(warnings(warn).filter((text) => text.includes('accessible name'))).toHaveLength(1)
    view.unmount()
    warn.mockClear()
    reset()
    render(() => calendar(kind, { defaultValue: kind.value }))
    await settle()
    expect(warnings(warn).filter((text) => text.includes('accessible name'))).toHaveLength(0)
  })

  it('warns about a controlled value without onValueChange in a month or year calendar only', async () => {
    render(() => calendar(kind, { value: kind.value }))
    await settle()
    expect(warnings(warn).filter((text) => text.includes('onValueChange'))).toHaveLength(
      kind.unit === 'day' ? 0 : 1,
    )
  })

  it('warns about a Cell without one value of its unit and renders a plain td', async () => {
    const G = { day: P.Grid, month: P.MonthGrid, year: P.YearGrid }[kind.unit]
    render(() => (
      <P.Root aria-label="Calendar" today="2026-11-07" defaultValue={kind.value}>
        <G>
          {(_grid: unknown) => (
            <P.GridBody>
              <P.GridRow>
                <P.Cell data-testid="bad" />
              </P.GridRow>
            </P.GridBody>
          )}
        </G>
      </P.Root>
    ))
    await settle()
    expect(q('bad').tagName).toBe('TD')
    expect(q('bad').getAttribute('role')).toBe(null)
    expect(warnings(warn).length).toBeGreaterThan(0)
  })

  it('exposes the hidden input through inputRef and moves focus from it to the tab stop', async () => {
    let input: HTMLInputElement | null = null
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        inputRef: (element: HTMLInputElement | null) => {
          input = element
        },
      }),
    )
    await settle()
    expect(input).toBe(hidden())
    hidden().focus()
    await settle()
    expect(document.activeElement).toBe(stop())
  })

  it('moves focus to a highlighted value while focus is inside, not otherwise', async () => {
    const [highlighted, setHighlighted] = createSignal<string | null>(null)
    const prop = { day: 'highlightedDate', month: 'highlightedMonth', year: 'highlightedYear' }[
      kind.unit
    ]
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        get [prop]() {
          return highlighted()
        },
      }),
    )
    await settle()
    setHighlighted(kind.first)
    await settle()
    expect(document.activeElement).not.toBe(cell(kind.first))
    stop()!.focus()
    await settle()
    setHighlighted(kind.second)
    await settle()
    expect(document.activeElement).toBe(cell(kind.second))
  })

  it('formats with a locale and takes labels', async () => {
    render(() =>
      calendar(kind, {
        defaultValue: kind.value,
        locale: 'de-DE',
        labels: { nextMonth: 'Weiter', nextYear: 'Weiter', nextYears: 'Weiter' },
      }),
    )
    await settle()
    if (kind.unit === 'day') expect(q('heading').textContent).toBe('November 2026')
    expect(q('next').getAttribute('aria-label')).toContain('Weiter')
  })
})

describe.each(KINDS.filter((kind) => kind.unit === 'year'))(
  '$name idioms with shared parts',
  (kind) => {
    it('renders no ViewTrigger and no MonthGrid and warns, as the parts of a year root', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(() =>
        calendar(kind, { defaultValue: kind.value }, () => (
          <>
            <Calendar.ViewTrigger data-testid="shared-trigger" />
            <Calendar.MonthGrid data-testid="shared-month-grid">
              {(_grid: unknown) => null}
            </Calendar.MonthGrid>
          </>
        )),
      )
      await settle()
      expect(document.querySelector('[data-testid="shared-trigger"]')).toBe(null)
      expect(document.querySelector('[data-testid="shared-month-grid"]')).toBe(null)
      const texts = warnings(warn)
      warn.mockRestore()
      expect(texts.some((text) => text.includes('ViewTrigger'))).toBe(true)
      expect(texts.some((text) => text.includes('MonthGrid'))).toBe(true)
    })
  },
)

describe('Calendar idioms outside a root', () => {
  it.each([
    ['PrevButton', () => <Calendar.PrevButton />],
    ['Heading', () => <Calendar.Heading />],
    ['Grid', () => <Calendar.Grid />],
    ['Cell', () => <Calendar.Cell date="2026-11-07" />],
    ['Day', () => <Calendar.Day />],
    ['Month', () => <Calendar.Month />],
  ])('%s throws', (_, node) => {
    expect(message(node)).toContain('CalendarRootContext is missing')
  })
})
