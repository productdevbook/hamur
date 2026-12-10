import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Calendar } from '../src/calendar'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { MonthCalendar } from '../src/month-calendar'
import { MonthRangeCalendar } from '../src/month-range-calendar'
import { RangeCalendar } from '../src/range-calendar'
import { YearCalendar } from '../src/year-calendar'
import { YearRangeCalendar } from '../src/year-range-calendar'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser } from './upstream/helpers'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
let expectNoLogs = true
beforeEach(() => {
  expectNoLogs = true
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  if (expectNoLogs) expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const hiddenInputs = (container: Element) =>
  [...container.querySelectorAll('input[aria-hidden="true"]')] as HTMLInputElement[]
const cell = (container: Element, value: string) =>
  container.querySelector(`[role="gridcell"][data-value="${value}"]`) as HTMLElement
const cells = (container: Element) =>
  [...container.querySelectorAll('[role="gridcell"]')] as HTMLElement[]
const active = () => document.activeElement as HTMLElement
const warned = (spy: unknown) =>
  (spy as { mock: { calls: unknown[][] } }).mock.calls.flat().map(String).join('\n')

type Kind = 'calendar' | 'range' | 'month' | 'monthRange' | 'year' | 'yearRange'
type Unit = 'day' | 'month' | 'year'

interface Config {
  C: typeof Calendar
  unit: Unit
  range: boolean
  value: unknown
  type: string
}

const KINDS: Record<Kind, Config> = {
  calendar: { C: Calendar, unit: 'day', range: false, value: '2026-11-12', type: 'date' },
  range: {
    C: RangeCalendar as unknown as typeof Calendar,
    unit: 'day',
    range: true,
    value: { start: '2026-11-10', end: '2026-11-14' },
    type: 'date',
  },
  month: {
    C: MonthCalendar as unknown as typeof Calendar,
    unit: 'month',
    range: false,
    value: '2026-06',
    type: 'month',
  },
  monthRange: {
    C: MonthRangeCalendar as unknown as typeof Calendar,
    unit: 'month',
    range: true,
    value: { start: '2026-02', end: '2026-04' },
    type: 'month',
  },
  year: {
    C: YearCalendar as unknown as typeof Calendar,
    unit: 'year',
    range: false,
    value: '2026',
    type: 'number',
  },
  yearRange: {
    C: YearRangeCalendar as unknown as typeof Calendar,
    unit: 'year',
    range: true,
    value: { start: '2025', end: '2027' },
    type: 'number',
  },
}
const NAMES = Object.keys(KINDS) as Kind[]
const each = NAMES.map((kind) => ({ kind, ...KINDS[kind] }))
const singles = each.filter((config) => !config.range)

const startOf = (config: Config) =>
  config.range ? (config.value as { start: string }).start : (config.value as string)

function dayGrid(C: typeof Calendar, offset = 0) {
  return h(C.Grid, { offset }, (grid: any) => [
    h(C.GridHeader, null, () =>
      h(C.GridRow, null, () =>
        grid.weekdays.map((weekday: any) =>
          h(C.HeaderCell, { key: weekday.index, weekday: weekday.index }),
        ),
      ),
    ),
    h(C.GridBody, null, () =>
      grid.weeks.map((week: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          week.map((day: any) => h(C.Cell, { key: day.date, date: day.date }, () => h(C.Day))),
        ),
      ),
    ),
  ])
}

function monthGrid(C: typeof Calendar, offset = 0) {
  return h(C.MonthGrid, { offset }, (grid: any) =>
    h(C.GridBody, null, () =>
      grid.rows.map((row: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          row.map((entry: any) =>
            h(C.Cell, { key: entry.month, month: entry.month }, () => h(C.Month)),
          ),
        ),
      ),
    ),
  )
}

function yearGrid(C: typeof Calendar, offset = 0) {
  return h(C.YearGrid, { offset }, (grid: any) =>
    h(C.GridBody, null, () =>
      grid.rows.map((row: any, index: number) =>
        h(C.GridRow, { key: index }, () =>
          row.map((entry: any) =>
            h(C.Cell, { key: entry.year, year: entry.year }, () => h(C.Year)),
          ),
        ),
      ),
    ),
  )
}

function parts(config: Config): VNode[] {
  const { C, unit } = config
  const head = [
    h(C.PrevButton, { 'data-testid': 'prev' }),
    h(C.Heading, { 'data-testid': 'heading' }),
  ]
  if (unit === 'year') {
    return [...head, h(C.NextButton, { 'data-testid': 'next' }), yearGrid(C)]
  }
  const body =
    unit === 'day' ? [dayGrid(C), monthGrid(C), yearGrid(C)] : [monthGrid(C), yearGrid(C)]
  return [
    ...head,
    h(C.ViewTrigger, { 'data-testid': 'view' }),
    h(C.NextButton, { 'data-testid': 'next' }),
    ...body,
  ]
}

const calendar = (
  config: Config,
  rootProps: Record<string, unknown> = {},
  children: () => VNode[] = () => parts(config),
) =>
  h(
    config.C.Root as never,
    {
      'data-testid': 'root',
      'aria-label': 'Value',
      today: '2026-11-07',
      name: 'value',
      ...rootProps,
    },
    children,
  )

/** The cell values of the first cells of the grid that are not `value`'s. */
const others = (container: Element, count: number, skip: string[] = []) =>
  cells(container)
    .map((element) => element.dataset.value as string)
    .filter((value) => !skip.includes(value))
    .slice(0, count)

const shift = (value: string, unit: Unit, by: number) => {
  if (unit === 'year') return String(Number(value) + by)
  if (unit === 'month') {
    const [year, month] = value.split('-').map(Number)
    const date = new Date(Date.UTC(year, month - 1 + by, 1))
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
  }
  const date = new Date(`${value}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + by)
  return date.toISOString().slice(0, 10)
}

describe.each(each)('$kind calendar: the idioms of the calendar before the primitive', (config) => {
  const { C, unit, range } = config
  const hasView = unit !== 'year'

  it('renders the group, then the hidden input, the range end input and the status', async () => {
    const container = mount(() => h('div', [calendar(config, { defaultValue: config.value })]))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Value')
    expect(root.getAttribute('data-view')).toBe(unit)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-range')).toBe(range)
    expect(root.hasAttribute('data-multiple')).toBe(false)
    expect(root.hasAttribute('data-disabled')).toBe(false)
    const inputs = hiddenInputs(container)
    expect(inputs).toHaveLength(range ? 2 : 1)
    expect(root.nextElementSibling).toBe(inputs[0])
    expect(inputs[0].type).toBe(config.type)
    expect(inputs[0].tabIndex).toBe(-1)
    expect(inputs[0].name).toBe(range ? 'value-start' : 'value')
    expect(inputs[0].value).toBe(startOf(config))
    if (range) {
      expect(inputs[1].name).toBe('value-end')
      expect(inputs[1].value).toBe((config.value as { end: string }).end)
      expect(inputs[1].type).toBe(config.type)
    }
    const status = container.querySelector('[role="status"]') as HTMLElement
    expect(status.tagName).toBe('SPAN')
    expect(status.previousElementSibling).toBe(inputs.at(-1))
    expect(status.nextElementSibling).toBe(null)
    expect(status.style.position).toBe('fixed')
  })

  it('renders the heading, the grid it names and the cells of its unit', async () => {
    const container = mount(() => calendar(config, { defaultValue: config.value }))
    await settle()
    const heading = byId(container, 'heading')
    expect(heading.tagName).toBe('H2')
    expect(heading.textContent).not.toBe('')
    expect(heading.getAttribute('aria-live')).toBe('polite')
    expect(heading.getAttribute('aria-atomic')).toBe('true')
    const grid = container.querySelector('table[role="grid"]') as HTMLElement
    expect(grid.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(heading.id).not.toBe('')
    expect(container.querySelectorAll('table[role="grid"]')).toHaveLength(1)
    const first = cells(container)[0]
    expect(first.tagName).toBe('TD')
    expect(first.getAttribute('aria-label')).toBeTruthy()
    expect(container.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
    expect(cell(container, startOf(config)).hasAttribute('data-selected')).toBe(true)
    expect(cell(container, startOf(config)).getAttribute('aria-selected')).toBe('true')
    expect(cell(container, startOf(config)).querySelector('span')).not.toBe(null)
    if (unit === 'day') {
      const headers = [...container.querySelectorAll('th')]
      expect(headers).toHaveLength(7)
      expect(headers[0].getAttribute('scope')).toBe('col')
      expect(headers[0].getAttribute('abbr')).toBe('Sunday')
      expect(headers[0].textContent).toBe('Sun')
      expect(heading.textContent).toBe('November 2026')
      expect(cell(container, '2026-11-07').hasAttribute('data-today')).toBe(true)
      expect(cell(container, '2026-11-07').getAttribute('aria-current')).toBe('date')
      expect(cell(container, '2026-11-12').textContent).toBe('12')
    } else if (unit === 'month') {
      expect(cell(container, '2026-11').hasAttribute('data-current')).toBe(true)
      expect(cell(container, '2026-03').textContent).toBe('Mar')
    } else {
      expect(cell(container, '2026').hasAttribute('data-current')).toBe(true)
      expect(cell(container, '2026').textContent).toBe('2026')
    }
  })

  it('is empty for a null value, and a controlled null stays empty', async () => {
    const container = mount(() => calendar(config, { value: null, onValueChange: () => {} }))
    await settle()
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(hiddenInputs(container)[0].value).toBe('')
    expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(0)
    expect(container.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1)
  })

  it('selects with a click, calling valueChange first with its details and update:value after', async () => {
    const calls: string[] = []
    const value = ref<unknown>(null)
    const { container, user } = await renderWithUser(() =>
      calendar(config, {
        value: value.value,
        onValueChange: (_next: unknown, details: { reason: string }) =>
          calls.push(`change:${details.reason}`),
        'onUpdate:value': (next: unknown) => {
          calls.push('update')
          value.value = next
        },
      }),
    )
    const [a, b] = unit === 'day' ? ['2026-11-10', '2026-11-14'] : others(container, 3, []).slice(1)
    await user.click(cell(container, a))
    if (range) {
      expect(calls).toEqual([])
      await user.click(cell(container, b))
      expect(calls).toEqual(['change:pointer', 'update'])
      expect(value.value).toEqual({ start: a, end: b })
      expect(hiddenInputs(container).map((input) => input.value)).toEqual([a, b])
      expect(cell(container, a).hasAttribute('data-range-start')).toBe(true)
      expect(cell(container, b).hasAttribute('data-range-end')).toBe(true)
    } else {
      expect(calls).toEqual(['change:pointer', 'update'])
      expect(value.value).toBe(a)
      expect(hiddenInputs(container)[0].value).toBe(a)
      expect(cell(container, a).getAttribute('aria-selected')).toBe('true')
      expect(byId(container, 'root').hasAttribute('data-empty')).toBe(false)
    }
    value.value = config.value
    await settle()
    expect(hiddenInputs(container)[0].value).toBe(startOf(config))
  })

  it('keeps a controlled value as it was when the change is canceled', async () => {
    const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) => details.cancel())
    const { container, user } = await renderWithUser(() =>
      calendar(config, { value: config.value, onValueChange }),
    )
    const [a, b] = unit === 'day' ? ['2026-11-20', '2026-11-22'] : others(container, 6, []).slice(4)
    await user.click(cell(container, a))
    if (range) await user.click(cell(container, b))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(hiddenInputs(container)[0].value).toBe(startOf(config))
    expect(cell(container, startOf(config)).getAttribute('aria-selected')).toBe('true')
  })

  it('moves focus with the arrow keys, from the roving tab stop', async () => {
    const { container, user } = await renderWithUser(() =>
      calendar(config, { defaultValue: config.value }),
    )
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    await settle()
    await user.keyboard('{ArrowRight}')
    expect(active().dataset.value).toBe(shift(stop.dataset.value!, unit, 1))
    expect(active().getAttribute('tabindex')).toBe('0')
    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(active().dataset.value).toBe(shift(stop.dataset.value!, unit, -1))
    expect(stop.getAttribute('tabindex')).toBe('-1')
  })

  it('pages with PageDown, moves focus into the new page and follows the heading', async () => {
    const { container, user } = await renderWithUser(() =>
      calendar(config, { defaultValue: config.value }),
    )
    const heading = byId(container, 'heading')
    const before = heading.textContent
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    await settle()
    await user.keyboard('{PageDown}')
    await settle()
    expect(heading.textContent).not.toBe(before)
    expect(container.contains(active())).toBe(true)
    expect(active().getAttribute('role')).toBe('gridcell')
    expect(active().dataset.value).not.toBe(stop.dataset.value)
  })

  it('pages with Next and Previous, and reports the bound with aria-disabled', async () => {
    const { container, user } = await renderWithUser(() =>
      calendar(config, { defaultValue: config.value }),
    )
    const heading = byId(container, 'heading')
    const first = heading.textContent
    const prev = byId(container, 'prev') as HTMLButtonElement
    const next = byId(container, 'next') as HTMLButtonElement
    expect(prev.tagName).toBe('BUTTON')
    expect(prev.type).toBe('button')
    expect(prev.getAttribute('aria-label')).toBeTruthy()
    expect(next.getAttribute('aria-label')).toBeTruthy()
    expect(next.hasAttribute('aria-disabled')).toBe(false)
    await user.click(next)
    expect(heading.textContent).not.toBe(first)
    await user.click(prev)
    expect(heading.textContent).toBe(first)
  })

  it('disables Previous and Next at the limits and calls their slot with the state', async () => {
    const limits =
      unit === 'day'
        ? { min: '2026-11-01', max: '2026-11-30' }
        : unit === 'month'
          ? { min: '2026-01', max: '2026-12' }
          : { min: '2020', max: '2031' }
    const container = mount(() =>
      calendar(config, { defaultValue: config.value, ...limits }, () => [
        h(C.PrevButton, { 'data-testid': 'prev' }, (slot: any) =>
          h('i', { 'data-testid': 'prev-state' }, `${slot.disabled}`),
        ),
        h(C.NextButton, { 'data-testid': 'next' }, (slot: any) =>
          h('i', { 'data-testid': 'next-state' }, `${slot.disabled}`),
        ),
        h(C.Heading),
        ...(unit === 'day' ? [dayGrid(C)] : unit === 'month' ? [monthGrid(C)] : [yearGrid(C)]),
      ]),
    )
    await settle()
    for (const id of ['prev', 'next']) {
      expect(byId(container, id).getAttribute('aria-disabled')).toBe('true')
      expect(byId(container, id).hasAttribute('data-disabled')).toBe(true)
      expect(byId(container, `${id}-state`).textContent).toBe('true')
    }
  })

  it('emits the visible page changes, update first after the change, and honors a cancel', async () => {
    const calls: string[] = []
    const model = ref<string>(unit === 'day' ? '2026-11' : '2026')
    const key = unit === 'day' ? 'visibleMonth' : 'visibleYear'
    const handler = unit === 'day' ? 'onVisibleMonthChange' : 'onVisibleYearChange'
    const { container, user } = await renderWithUser(() =>
      calendar(config, {
        defaultValue: config.value,
        [key]: model.value,
        [handler]: (next: string, details: { reason: string }) =>
          calls.push(`change:${details.reason}`),
        [`onUpdate:${key}`]: (next: string) => {
          calls.push('update')
          model.value = next
        },
      }),
    )
    if (unit === 'year') {
      expect(byId(container, 'heading').textContent).not.toBe('')
    }
    await user.click(byId(container, 'next'))
    expect(calls).toEqual(['change:pointer', 'update'])
    expect(model.value).not.toBe(unit === 'day' ? '2026-11' : '2026')
    if (unit === 'day') expect(model.value).toBe('2026-12')

    const canceled = vi.fn((_value: string, details: { cancel(): void }) => details.cancel())
    const other = await renderWithUser(() =>
      calendar(config, { defaultValue: config.value, [handler]: canceled }),
    )
    const heading = byId(other.container, 'heading')
    const first = heading.textContent
    await other.user.click(byId(other.container, 'next'))
    expect(canceled).toHaveBeenCalledTimes(1)
    expect(heading.textContent).toBe(first)
  })

  if (hasView) {
    it('shows the next view with the ViewTrigger, emitting viewChange and update:view', async () => {
      const calls: string[] = []
      const view = ref<string>(unit)
      const slotState = ref('')
      const { container, user } = await renderWithUser(() =>
        calendar(
          config,
          {
            defaultValue: config.value,
            view: view.value,
            onViewChange: (_next: string, details: { reason: string }) =>
              calls.push(`change:${details.reason}`),
            'onUpdate:view': (next: string) => {
              calls.push('update')
              view.value = next
            },
          },
          () => [
            h(C.Heading, { 'data-testid': 'heading' }),
            h(C.ViewTrigger, { 'data-testid': 'view' }, (slot: any) => {
              slotState.value = `${slot.view}:${slot.disabled}`
              return 'toggle'
            }),
            ...(unit === 'day'
              ? [dayGrid(C), monthGrid(C), yearGrid(C)]
              : [monthGrid(C), yearGrid(C)]),
          ],
        ),
      )
      const trigger = byId(container, 'view')
      expect(trigger.tagName).toBe('BUTTON')
      expect(trigger.getAttribute('data-view')).toBe(unit)
      expect(trigger.getAttribute('aria-label')).toBeTruthy()
      expect(slotState.value).toBe(`${unit}:false`)
      await user.click(trigger)
      expect(calls).toEqual(['change:pointer', 'update'])
      expect(byId(container, 'root').getAttribute('data-view')).toBe(view.value)
      expect(view.value).not.toBe(unit)
      expect(container.querySelectorAll('table[role="grid"]')).toHaveLength(1)
      expect(trigger.getAttribute('data-view')).toBe(view.value)
    })

    it('shows a finer view from a navigation cell and returns the choice to the first view', async () => {
      const { container, user } = await renderWithUser(() =>
        calendar(config, { defaultValue: config.value, defaultView: 'year' }),
      )
      expect(byId(container, 'root').getAttribute('data-view')).toBe('year')
      const target = container.querySelector('[role="gridcell"][data-value="2027"]') as HTMLElement
      await user.click(target)
      expect(byId(container, 'root').getAttribute('data-view')).toBe(
        unit === 'day' ? 'month' : 'month',
      )
      expect(container.querySelectorAll('table[role="grid"]')).toHaveLength(1)
    })
  } else {
    it('renders no ViewTrigger and no MonthGrid, with a warning each', async () => {
      expectNoLogs = false
      resetLogOnce()
      const warn = vi.mocked(console.warn).mockImplementation(() => {})
      const error = vi.mocked(console.error).mockImplementation(() => {})
      const container = mount(() =>
        calendar(config, { defaultValue: config.value }, () => [
          h(Calendar.ViewTrigger, { 'data-testid': 'view' }),
          h(Calendar.MonthGrid, null, () => h('i', { 'data-testid': 'month-grid' })),
          yearGrid(C),
        ]),
      )
      await settle()
      expect(byId(container, 'view')).toBe(null)
      expect(byId(container, 'month-grid')).toBe(null)
      expect(container.querySelectorAll('table[role="grid"]')).toHaveLength(1)
      const text = warned(warn) + warned(error)
      expect(text).toMatch(/ViewTrigger/)
      expect(text).toMatch(/MonthGrid/)
    })
  }

  it('calls the Grid, MonthGrid and YearGrid slots with their data', async () => {
    const seen: Record<string, string[]> = {}
    const record = (name: string) => (grid: any) => {
      seen[name] = Object.keys(grid).toSorted()
      return null
    }
    mount(() =>
      calendar(config, { defaultValue: config.value, defaultView: unit }, () => [
        h(Calendar.Grid, null, record('grid')),
        ...(unit === 'year' ? [] : [h(Calendar.MonthGrid, null, record('month'))]),
        h(Calendar.YearGrid, null, record('year')),
      ]),
    )
    await settle()
    if (unit === 'day') expect(seen.grid).toEqual(['label', 'month', 'weekdays', 'weeks'])
    else expect(seen.grid).toBeUndefined()
    if (unit === 'month') expect(seen.month).toEqual(['label', 'rows', 'year'])
    else expect(seen.month).toBeUndefined()
    if (unit === 'year') expect(seen.year).toEqual(['first', 'label', 'last', 'rows'])
    else expect(seen.year).toBeUndefined()
  })

  it('calls the Cell and the unit part slots with the state', async () => {
    const container = mount(() =>
      calendar(config, { defaultValue: config.value }, () => {
        const Unit = unit === 'day' ? C.Day : unit === 'month' ? C.Month : C.Year
        const grid = unit === 'day' ? C.Grid : unit === 'month' ? C.MonthGrid : C.YearGrid
        const key = unit === 'day' ? 'date' : unit
        return [
          h(grid as never, null, (data: any) => {
            const entries = unit === 'day' ? data.weeks.flat() : data.rows.flat()
            return entries.slice(0, 40).map((entry: any) => {
              const value = entry[unit === 'day' ? 'date' : unit]
              return h(
                C.Cell,
                { key: value, [key]: value },
                {
                  default: (slot: any) => [
                    h(Unit as never, null, (part: any) =>
                      h('i', { class: 'part', 'data-v': value }, `${part.selected}`),
                    ),
                    h('b', { class: 'cell', 'data-v': value }, `${slot.selected}:${slot.disabled}`),
                  ],
                },
              )
            })
          }),
        ]
      }),
    )
    await settle()
    const selected = startOf(config)
    expect(container.querySelector(`.cell[data-v="${selected}"]`)!.textContent).toBe('true:false')
    expect(container.querySelector(`.part[data-v="${selected}"]`)!.textContent).toBe('true')
  })

  it('marks the group and the controls with the state attributes', async () => {
    const container = mount(() =>
      calendar(config, {
        defaultValue: config.value,
        disabled: true,
        readOnly: true,
        required: true,
      }),
    )
    await settle()
    const root = byId(container, 'root')
    for (const name of ['disabled', 'readonly', 'required']) {
      expect(root.hasAttribute(`data-${name}`)).toBe(true)
    }
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    const input = hiddenInputs(container)[0]
    expect(input.disabled).toBe(true)
    expect(input.required).toBe(true)
    expect(input.readOnly).toBe(true)
    expect(byId(container, 'prev').getAttribute('aria-disabled')).toBe('true')
    expect(cells(container)[0].getAttribute('aria-disabled')).toBe('true')
  })

  it('ignores a press while disabled and while read-only, which still pages', async () => {
    const onValueChange = vi.fn()
    const { container, user } = await renderWithUser(() =>
      h('div', [
        calendar(config, { defaultValue: config.value, disabled: true, onValueChange }),
        calendar(config, {
          defaultValue: config.value,
          readOnly: true,
          onValueChange,
          'data-testid': 'readonly',
        }),
      ]),
    )
    const [a] = unit === 'day' ? ['2026-11-20'] : others(container, 6, []).slice(5)
    await user.click(container.querySelector(`[data-value="${a}"]`) as HTMLElement)
    await user.click(
      byId(container, 'readonly').querySelector(`[data-value="${a}"]`) as HTMLElement,
    )
    expect(onValueChange).not.toHaveBeenCalled()
    const heading = byId(byId(container, 'readonly'), 'heading')
    const first = heading.textContent
    await user.click(byId(byId(container, 'readonly'), 'next'))
    expect(heading.textContent).not.toBe(first)
  })

  it('pins the hidden input to the viewport and gives it an id while it has no name', async () => {
    const container = mount(() =>
      calendar(config, { name: undefined, form: 'outer', defaultValue: config.value }),
    )
    await settle()
    const input = hiddenInputs(container)[0]
    expect(input.getAttribute('name')).toBe(null)
    expect(input.id).toMatch(/^base-ui-.+-hidden-input$/)
    expect(input.getAttribute('form')).toBe('outer')
    expect(input.style.position).toBe('fixed')
  })

  it('hands the hidden input to inputRef, as a function and as an object', async () => {
    const fn = vi.fn()
    const object: { current: HTMLInputElement | null } = { current: null }
    const container = mount(() =>
      h('div', [
        calendar(config, { inputRef: fn }),
        calendar(config, { inputRef: object, 'aria-label': 'Other' }),
      ]),
    )
    await settle()
    const inputs = hiddenInputs(container)
    expect(fn).toHaveBeenCalledWith(inputs[0])
    expect(object.current).toBe(range ? inputs[2] : inputs[1])
  })

  it('takes class, style, render and ref like any part, and exposes the Root element as $el', async () => {
    const element = ref<{ $el: HTMLElement } | null>(null)
    const container = mount(() =>
      h(
        C.Root as never,
        {
          'data-testid': 'root',
          'aria-label': 'Value',
          today: '2026-11-07',
          ref: element,
          class: 'a',
          style: { opacity: '0.5' },
        },
        () => [
          h(C.Heading, { 'data-testid': 'heading', class: 'b', style: { margin: '1px' } }),
          h(C.NextButton, {
            'data-testid': 'next',
            render: (props: Record<string, unknown>) => h('a', props),
          }),
        ],
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.classList.contains('a')).toBe(true)
    expect(root.style.opacity).toBe('0.5')
    expect(element.value?.$el).toBe(root)
    expect(byId(container, 'heading').classList.contains('b')).toBe(true)
    expect(byId(container, 'heading').style.margin).toBe('1px')
    expect(byId(container, 'next').tagName).toBe('A')
  })

  it('follows a changed aria-label and a new locale', async () => {
    const label = ref('First')
    const locale = ref('en-US')
    const container = mount(() =>
      calendar(config, {
        'aria-label': label.value,
        locale: locale.value,
        defaultValue: config.value,
      }),
    )
    await settle()
    const root = byId(container, 'root')
    const heading = byId(container, 'heading')
    expect(root.getAttribute('aria-label')).toBe('First')
    label.value = 'Second'
    await settle()
    expect(root.getAttribute('aria-label')).toBe('Second')
    locale.value = 'fr-FR'
    await settle()
    expect(root.getAttribute('aria-label')).toBe('Second')
    if (unit === 'day') expect(heading.textContent).toBe('novembre 2026')
    else expect(heading.textContent).not.toBe('')
    expect(hiddenInputs(container)[0].value).toBe(startOf(config))
  })

  it('is named by a Field label, described by its description, and takes the Field name', async () => {
    const container = mount(() =>
      h(Field.Root, { 'data-testid': 'field', name: 'fieldName', invalid: true }, () => [
        h(
          Field.Label,
          { 'data-testid': 'label', nativeLabel: false, render: h('div') },
          () => 'Label',
        ),
        h(C.Root as never, { 'data-testid': 'root', name: 'own', today: '2026-11-07' }, () =>
          parts(config),
        ),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Help'),
      ]),
    )
    await settle()
    const root = byId(container, 'root')
    const label = byId(container, 'label')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(root.getAttribute('aria-describedby')).toBe(byId(container, 'description').id)
    expect(root.hasAttribute('aria-invalid')).toBe(false)
    expect(root.hasAttribute('data-invalid')).toBe(true)
    expect(hiddenInputs(container)[0].name).toBe(range ? 'fieldName-start' : 'fieldName')
    expect(hiddenInputs(container)[0].getAttribute('aria-describedby')).toContain(
      byId(container, 'description').id,
    )
  })

  it('is named by a Fieldset legend when no Field label does, and by its own aria-labelledby first', async () => {
    const container = mount(() =>
      h('div', [
        h(Fieldset.Root, null, () => [
          h(Fieldset.Legend, { 'data-testid': 'legend' }, () => 'Legend'),
          h(C.Root as never, { 'data-testid': 'root', today: '2026-11-07' }, () => parts(config)),
        ]),
      ]),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-labelledby')).toBe(
      byId(container, 'legend').id,
    )
  })

  it('fills, dirties and touches its Field, and validates on blur', async () => {
    const { container, user } = await renderWithUser(() =>
      h(Field.Root, { 'data-testid': 'field', validationMode: 'onBlur' }, () => [
        h(C.Root as never, { 'aria-label': 'Value', today: '2026-11-07' }, () => parts(config)),
        h('button', { 'data-testid': 'outside' }),
      ]),
    )
    const fieldRoot = byId(container, 'field')
    expect(fieldRoot.hasAttribute('data-filled')).toBe(false)
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    await settle()
    expect(fieldRoot.hasAttribute('data-focused')).toBe(true)
    const [a, b] = unit === 'day' ? ['2026-11-10', '2026-11-14'] : others(container, 3, []).slice(1)
    await user.click(cell(container, a))
    if (range) await user.click(cell(container, b))
    expect(fieldRoot.hasAttribute('data-filled')).toBe(true)
    expect(fieldRoot.hasAttribute('data-dirty')).toBe(true)
    expect(fieldRoot.hasAttribute('data-touched')).toBe(false)
    byId(container, 'outside').focus()
    await settle()
    expect(fieldRoot.hasAttribute('data-focused')).toBe(false)
    expect(fieldRoot.hasAttribute('data-touched')).toBe(true)
  })

  it('reports a required empty calendar as invalid through its hidden input', async () => {
    const container = mount(() =>
      h(Form, { 'data-testid': 'form' }, () => [
        h(Field.Root, { name: 'value', 'data-testid': 'field' }, () => [
          h(C.Root as never, { 'aria-label': 'Value', required: true, today: '2026-11-07' }, () =>
            parts(config),
          ),
        ]),
      ]),
    )
    await settle()
    const input = hiddenInputs(container)[0]
    expect(input.required).toBe(true)
    expect(input.validity.valueMissing).toBe(true)
    expect(input.name).toBe(range ? 'value-start' : 'value')
  })

  it('throws the Base UI error for a part outside a Root, a Cell outside a grid and a Day outside a Cell', async () => {
    const errors: unknown[] = []
    for (const render of [
      () => h(C.Heading),
      () => h(C.Root as never, { 'aria-label': 'x' }, () => h(C.Cell, { date: '2026-11-07' })),
      () =>
        h(C.Root as never, { 'aria-label': 'x' }, () =>
          h(unit === 'day' ? C.Grid : unit === 'month' ? C.MonthGrid : C.YearGrid, null, () =>
            h(unit === 'day' ? C.Day : unit === 'month' ? C.Month : C.Year),
          ),
        ),
    ]) {
      const container = document.createElement('div')
      const app = createApp({ render })
      app.config.errorHandler = (error) => errors.push(error)
      app.config.warnHandler = () => {}
      app.mount(container)
      app.unmount()
    }
    expect(String(errors[0])).toContain('CalendarRootContext is missing')
    expect(String(errors[1])).toContain('CalendarGridContext is missing')
    expect(String(errors[2])).toContain('CalendarCellContext is missing')
    for (const error of errors) expect(String(error)).toContain('Base UI:')
  })

  const render = () => calendar(config, { defaultValue: config.value })

  it('renders on the server and hydrates without a log', async () => {
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="group"')
    expect(html).toContain('role="gridcell"')
    expect(html).toContain('role="status"')
    expect(html).toContain('name="value')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(container.innerHTML.replace(/=""/g, '')).toBe(html.replace(/=""/g, ''))
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    stop.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await settle()
    expect(active().dataset.value).toBe(shift(stop.dataset.value!, unit, 1))
  })

  it('swaps the arrow keys in a right-to-left DirectionProvider', async () => {
    const { container, user } = await renderWithUser(() =>
      h(DirectionProvider, { direction: 'rtl' }, () =>
        calendar(config, { defaultValue: config.value }),
      ),
    )
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    await settle()
    await user.keyboard('{ArrowLeft}')
    expect(active().dataset.value).toBe(shift(stop.dataset.value!, unit, 1))
  })

  it('moves focus to a changed highlighted value while focus is inside, and reports focus', async () => {
    const key =
      unit === 'day' ? 'highlightedDate' : unit === 'month' ? 'highlightedMonth' : 'highlightedYear'
    const target = shift(startOf(config), unit, 2)
    const highlighted = ref<string | null>(null)
    const onHighlightChange = vi.fn()
    const { container } = await renderWithUser(() =>
      calendar(config, {
        defaultValue: config.value,
        [key]: highlighted.value,
        onHighlightChange,
      }),
    )
    const stop = container.querySelector('[role="gridcell"][tabindex="0"]') as HTMLElement
    stop.focus()
    await settle()
    expect(onHighlightChange).toHaveBeenLastCalledWith(stop.dataset.value)
    highlighted.value = target
    await settle()
    await settle()
    expect(active().dataset.value).toBe(target)
    expect(onHighlightChange).toHaveBeenLastCalledWith(target)
  })

  if (range) {
    it('previews the range, announces it, and cancels the pending range with Escape', async () => {
      const onValueChange = vi.fn()
      const { container, user } = await renderWithUser(() => calendar(config, { onValueChange }))
      const [a, b] =
        unit === 'day' ? ['2026-11-10', '2026-11-12'] : others(container, 4, []).slice(1)
      await user.click(cell(container, a))
      const status = container.querySelector('[role="status"]') as HTMLElement
      expect(status.textContent).not.toBe('')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}')
      expect(cell(container, shift(a, unit, 1)).hasAttribute('data-preview')).toBe(true)
      await user.keyboard('{Escape}')
      expect(cell(container, shift(a, unit, 1)).hasAttribute('data-preview')).toBe(false)
      await user.click(cell(container, a))
      await user.hover(cell(container, b))
      expect(cell(container, b).hasAttribute('data-preview-end')).toBe(true)
      await user.keyboard('{Enter}')
    })

    it('commits the range once with the keyboard reason', async () => {
      const onValueChange = vi.fn()
      const { container, user } = await renderWithUser(() => calendar(config, { onValueChange }))
      const [a] = unit === 'day' ? ['2026-11-10'] : others(container, 3, []).slice(1)
      cell(container, a).focus()
      await settle()
      await user.keyboard('{Enter}{ArrowRight}{ArrowRight}{Enter}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toEqual({ start: a, end: shift(a, unit, 2) })
      expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(cell(container, shift(a, unit, 1)).hasAttribute('data-in-range')).toBe(true)
    })
  }
})

describe.each(singles)('$kind calendar: selecting several values', (config) => {
  const { unit } = config

  it('submits one hidden input per value and toggles with maxSelected', async () => {
    const { container, user } = await renderWithUser(() =>
      calendar(config, { multiple: true, defaultValue: [startOf(config)], maxSelected: 2 }),
    )
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-multiple')).toBe(true)
    const inputs = [...container.querySelectorAll<HTMLInputElement>('input[name="value"]')]
    expect(inputs.map((input) => input.value)).toEqual([startOf(config)])
    const more = shift(startOf(config), unit, 1)
    await user.click(cell(container, more))
    expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(2)
    expect(
      [...container.querySelectorAll<HTMLInputElement>('input[name="value"]')].map(
        (input) => input.value,
      ),
    ).toEqual([startOf(config), more])
    await user.click(cell(container, shift(startOf(config), unit, 2)))
    expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(2)
    await user.click(cell(container, more))
    expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(1)
  })
})

describe.each(each.filter((config) => config.unit !== 'day'))(
  '$kind calendar: the form reset and the controlled warnings',
  (config) => {
    it('restores the default value when its form is reset', async () => {
      const { container, user } = await renderWithUser(() =>
        h('form', { 'data-testid': 'form' }, [calendar(config, { defaultValue: config.value })]),
      )
      const input = hiddenInputs(container)[0]
      const [a, b] = others(container, 5, [startOf(config)]).slice(2)
      await user.click(cell(container, a))
      if (config.range) await user.click(cell(container, b))
      expect(input.value).not.toBe(startOf(config))
      ;(byId(container, 'form') as HTMLFormElement).reset()
      await settle()
      await new Promise((resolve) => setTimeout(resolve, 20))
      await settle()
      expect(hiddenInputs(container)[0].value).toBe(startOf(config))
      expect(cell(container, startOf(config)).getAttribute('aria-selected')).toBe('true')
    })

    it('warns for a value without onValueChange, and not for a handler, v-model or read-only', async () => {
      expectNoLogs = false
      resetLogOnce()
      const warn = vi.mocked(console.warn).mockImplementation(() => {})
      const error = vi.mocked(console.error).mockImplementation(() => {})
      mount(() => h('div', [calendar(config, { value: config.value })]))
      await settle()
      expect(warned(warn) + warned(error)).toMatch(/onValueChange|value/)
      warn.mockClear()
      error.mockClear()
      resetLogOnce()
      mount(() =>
        h('div', [
          calendar(config, { value: config.value, onValueChange: () => {} }),
          calendar(config, { value: config.value, 'onUpdate:value': () => {} }),
          calendar(config, { value: config.value, readOnly: true }),
        ]),
      )
      await settle()
      expect(warned(warn) + warned(error)).toBe('')
    })
  },
)

describe.each(each)('$kind calendar: development warnings', (config) => {
  it('warns once for a calendar with no accessible name', async () => {
    expectNoLogs = false
    resetLogOnce()
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    mount(() => h(config.C.Root as never, null, () => h(config.C.Heading)))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(warned(warn) + warned(error)).toMatch(/accessible name|aria-label/i)
  })

  it.skipIf(config.range)('warns when the value goes from controlled to uncontrolled', async () => {
    expectNoLogs = false
    resetLogOnce()
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const value = ref<unknown>(config.value)
    mount(() => calendar(config, { value: value.value, onValueChange: () => {}, readOnly: true }))
    await settle()
    expect(warned(warn) + warned(error)).toBe('')
    value.value = undefined
    await settle()
    expect(warned(warn) + warned(error)).toMatch(/uncontrolled|controlled/)
  })

  it('warns for a Cell without exactly one value of its grid, and renders it plain', async () => {
    expectNoLogs = false
    resetLogOnce()
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const { C, unit } = config
    const Grid = unit === 'day' ? C.Grid : unit === 'month' ? C.MonthGrid : C.YearGrid
    const container = mount(() =>
      calendar(config, { defaultValue: config.value }, () => [
        h(Grid as never, null, () =>
          h(C.GridBody, null, () =>
            h(C.GridRow, null, () => h(C.Cell, { 'data-testid': 'plain' })),
          ),
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'plain').getAttribute('role')).toBe(null)
    expect(warned(warn) + warned(error)).toMatch(/Cell/)
  })
})

describe('the day calendar: the idioms that only days have', () => {
  it('hides the outside days that the next visible month shows', async () => {
    const container = mount(() =>
      calendar(KINDS.calendar, { visibleMonths: 2 }, () => {
        const C = Calendar
        return [
          h(C.Heading, { offset: 0 }),
          h(C.Heading, { offset: 1 }),
          dayGrid(C, 0),
          dayGrid(C, 1),
        ]
      }),
    )
    await settle()
    const duplicates = container.querySelectorAll('[data-value="2026-12-01"]')
    expect(duplicates).toHaveLength(2)
    expect(duplicates[0].getAttribute('aria-hidden')).toBe('true')
    expect(duplicates[0].querySelector('span')).toBe(null)
    const grids = container.querySelectorAll('table[role="grid"]')
    expect(grids[1].getAttribute('aria-labelledby')).toBe(container.querySelectorAll('h2')[1].id)
    expect(container.querySelectorAll('h2')[1].hasAttribute('aria-live')).toBe(false)
  })

  it('marks outside days, weekends and unavailable and disabled days', async () => {
    const container = mount(() =>
      calendar(KINDS.calendar, {
        isDateUnavailable: (date: string) => date === '2026-11-18',
        isDateDisabled: (date: string) => date === '2026-11-19',
      }),
    )
    await settle()
    expect(cell(container, '2026-11-18').hasAttribute('data-unavailable')).toBe(true)
    expect(cell(container, '2026-11-19').hasAttribute('data-disabled')).toBe(true)
    expect(cell(container, '2026-11-19').getAttribute('aria-disabled')).toBe('true')
    expect(cell(container, '2026-11-08').hasAttribute('data-weekend')).toBe(true)
    expect(cell(container, '2026-11-02').hasAttribute('data-weekend')).toBe(false)
    expect(cell(container, '2026-11-01').hasAttribute('data-outside-month')).toBe(false)
    expect(cell(container, '2026-12-01').hasAttribute('data-outside-month')).toBe(true)
  })

  it('shows today after mount only, as the server has no clock', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () => calendar(KINDS.calendar, { today: undefined, defaultValue: '2026-11-12' }),
      }),
    )
    expect(html).not.toContain('data-today')
    const container = mount(() => calendar(KINDS.calendar, { today: undefined }))
    await settle()
    expect(container.querySelectorAll('[data-today]').length).toBeLessThanOrEqual(2)
  })

  it('follows the first day of the week and fixed weeks', async () => {
    const container = mount(() =>
      calendar(KINDS.calendar, { firstDayOfWeek: 1, fixedWeeks: true, defaultValue: '2026-11-12' }),
    )
    await settle()
    expect(container.querySelector('th')!.getAttribute('abbr')).toBe('Monday')
    expect(container.querySelectorAll('tbody tr')).toHaveLength(6)
  })

  it('names the Previous and Next buttons from labels', async () => {
    const container = mount(() =>
      calendar(KINDS.calendar, { labels: { nextMonth: 'Later', previousMonth: 'Earlier' } }),
    )
    await settle()
    expect(byId(container, 'next').getAttribute('aria-label')).toBe('Later')
    expect(byId(container, 'prev').getAttribute('aria-label')).toBe('Earlier')
  })

  it('selects with Enter and Space and pages with Home, End and the arrows', async () => {
    const onValueChange = vi.fn()
    const { container, user } = await renderWithUser(() =>
      calendar(KINDS.calendar, { defaultValue: '2026-11-12', onValueChange }),
    )
    cell(container, '2026-11-12').focus()
    await settle()
    await user.keyboard('{ArrowDown}')
    expect(active().dataset.value).toBe('2026-11-19')
    await user.keyboard('{Enter}')
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-19')
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    await user.keyboard('{ArrowRight} ')
    expect(onValueChange.mock.calls[1][0]).toBe('2026-11-20')
    await user.keyboard('{Home}')
    expect(active().dataset.value).toBe('2026-11-15')
    await user.keyboard('{End}')
    expect(active().dataset.value).toBe('2026-11-21')
    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(byId(container, 'heading').textContent).toBe('December 2026')
    expect(active().dataset.value).toBe('2026-12-05')
  })

  it('keeps a disallowed empty selection and clears a selected date otherwise', async () => {
    const { container, user } = await renderWithUser(() =>
      h('div', [
        calendar(KINDS.calendar, { defaultValue: '2026-11-12', 'data-testid': 'clearable' }),
        calendar(KINDS.calendar, {
          defaultValue: '2026-11-12',
          disallowEmptySelection: true,
          'data-testid': 'kept',
        }),
      ]),
    )
    await user.click(byId(container, 'clearable').querySelector('[data-value="2026-11-12"]')!)
    await user.click(byId(container, 'kept').querySelector('[data-value="2026-11-12"]')!)
    expect(byId(container, 'clearable').hasAttribute('data-empty')).toBe(true)
    expect(byId(container, 'kept').hasAttribute('data-empty')).toBe(false)
  })

  it('supports v-model:value and v-model:visibleMonth like a day calendar always did', async () => {
    const value = ref<string | null>(null)
    const month = ref('2026-11')
    const { container, user } = await renderWithUser(() =>
      calendar(KINDS.calendar, {
        value: value.value,
        'onUpdate:value': (next: string | null) => (value.value = next),
        visibleMonth: month.value,
        'onUpdate:visibleMonth': (next: string) => (month.value = next),
      }),
    )
    await user.click(cell(container, '2026-11-12'))
    expect(value.value).toBe('2026-11-12')
    await user.click(byId(container, 'next'))
    expect(month.value).toBe('2026-12')
    expect(byId(container, 'heading').textContent).toBe('December 2026')
    month.value = '2027-01'
    await settle()
    expect(byId(container, 'heading').textContent).toBe('January 2027')
  })

  it('does not leak the v-model listeners of the visible month and year to the element', async () => {
    const container = mount(() =>
      calendar(KINDS.calendar, {
        'onUpdate:visibleMonth': () => {},
        'onUpdate:visibleYear': () => {},
        'onUpdate:value': () => {},
        'onUpdate:view': () => {},
      }),
    )
    await settle()
    expect(
      byId(container, 'root')
        .getAttributeNames()
        .some((name) => name.startsWith('onupdate')),
    ).toBe(false)
  })
})
