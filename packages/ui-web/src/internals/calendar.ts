/**
 * The calendar grids on web (Calendar, RangeCalendar, MonthCalendar, MonthRangeCalendar,
 * YearCalendar, YearRangeCalendar, and the pickers' calendars): the elements of one calendar
 * primitive (`defineCalendarParts`), whose root is a form-associated control with no hidden
 * input. A Grid, MonthGrid or YearGrid the author leaves empty renders its own rows of Cells (the
 * web spelling of the five's children function), keyed by their value and kept while the page
 * changes; a Cell reads its grid's unit and month, and a Day, Month or Year its Cell's value.
 */
import {
  formatDayNumber,
  getCalendarDayState,
  getCalendarPeriodText,
  getWeekdayName,
  parseDate,
} from '@hamur/ui-core'
import type { CalendarModel, CalendarUnit, DateString } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { resolveCalendarCellUnit } from '@hamur/ui-dom/calendar'
import {
  CalendarFieldLink,
  calendarHiddenInputs,
  calendarModel,
  calendarStatus,
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarMonthGridData,
  getCalendarYearGridData,
  isCalendarViewShown,
} from '@hamur/ui-dom/calendar-primitive'
import type { CalendarApi, calendarTags } from '@hamur/ui-dom/calendar-primitive'
import { addStatus } from './commit'
import { changeEvents } from './events'
import { groupRoot, isRtl } from './field'
import { listForm } from './list-form'
import { valueAttribute } from './own-parts'
import { ELEMENT_PREFIX } from './prefix'
import { defineParts, instanceOf } from './primitive'
import type { DefineOptions, Elements, PartHooks } from './primitive'
import { fallbackText } from './text'

type Primitive = Parameters<typeof defineParts>[0]
type Props = Record<string, unknown>
type View = { state: unknown; options: unknown }

/** The rows a grid renders: each row's cells, by the cell attribute and value. */
interface GridRows {
  readonly header?: readonly number[]
  readonly rows: readonly (readonly string[])[]
}

/** The callbacks a root also dispatches as `<key>change` events. */
const CHANGES = ['visibleMonth', 'visibleYear', 'highlight']
const GRID_UNITS = { grid: 'day', 'month-grid': 'month', 'year-grid': 'year' } as const
const CELL_KEY = { day: 'date', month: 'month', year: 'year' } as const
const VALUE_PART = { day: 'day', month: 'month', year: 'year' } as const

/** What a grid tells the Cells inside it: its unit and the month it shows. */
const grids = new WeakMap<Element, { unit: CalendarUnit; month: string }>()
const readers = new WeakMap<Element, Set<() => void>>()
/** The elements a grid rendered itself. */
export const made = new WeakSet<Element>()
/** The render of each grid of a calendar instance. */
const updaters = new WeakMap<object, Set<() => void>>()
/** Each Cell's value attributes as its options last read them. */
const cellValues = new WeakMap<Element, string>()

export const notify = (element: Element) => {
  for (const read of readers.get(element) ?? []) read()
}
/** Calls `read` when the part `element` tells the parts inside it that what they read changed. */
export function follow(element: Element | null | undefined, read: () => void) {
  if (!element) return () => {}
  let set = readers.get(element)
  if (!set) readers.set(element, (set = new Set()))
  set.add(read)
  return () => set.delete(read)
}

const modelOf = (view: View) => calendarModel(view.state, view.options)

/** The pickers' Calendars: each is a root of the calendar parts written inside it. */
export const PICKER_CALENDARS = [
  'date-picker',
  'date-range-picker',
  'month-picker',
  'month-range-picker',
  'year-picker',
  'year-range-picker',
].map((picker) => `${ELEMENT_PREFIX}-${picker}-calendar`)

/** Whether the author left the grid's `<table>` empty, so its content is the grid's own. */
export const ownContent = (table: Element) =>
  [...table.childNodes].every((node) =>
    node.nodeType === 3 ? !node.textContent?.trim() : made.has(node as Element),
  )

/**
 * A part element the grid renders itself, with the native element it wraps (`tag`: a table's
 * section, row or cell) when the slot's is one.
 */
export function makePart(
  owner: Element,
  name: string,
  tag?: string,
  attributes: Record<string, string> = {},
) {
  const created = owner.ownerDocument.createElement(name)
  for (const [key, value] of Object.entries(attributes)) created.setAttribute(key, value)
  if (tag) created.append(owner.ownerDocument.createElement(tag))
  made.add(created)
  return created
}

/** The native element a part wraps, which holds the parts inside it. */
export const inner = (part: Element) => part.firstElementChild!

/** The `count` children of `parent`'s native element, each `at(index)`, in order. */
function fill(parent: Element, count: number, at: (index: number) => Element) {
  const box = inner(parent)
  for (let index = 0; index < count; index += 1) {
    const child = at(index)
    if (box.children[index] !== child) box.insertBefore(child, box.children[index] ?? null)
  }
  while (box.children.length > count) box.lastElementChild!.remove()
}

/** The rows of a grid of `unit` for the visible page `offset`, `null` while its view is hidden. */
function rowsOf(model: CalendarModel, unit: CalendarUnit, offset: number): GridRows | null {
  if (!isCalendarViewShown(model, unit)) return null
  if (unit === 'day') {
    const grid = getCalendarGridData(model, offset)
    return {
      header: grid.weekdays.map((weekday) => weekday.index),
      rows: grid.weeks.map((week) => week.map((day) => day.date)),
    }
  }
  const grid =
    unit === 'month'
      ? getCalendarMonthGridData(model, offset).rows.map((row) => row.map((entry) => entry.month))
      : getCalendarYearGridData(model, offset).rows.map((row) => row.map((entry) => entry.year))
  return { rows: grid }
}

/**
 * The parts of a calendar of `root` (its element name), as `defineParts` takes them: the root is
 * its Field's control and adds the status region after itself; each grid renders its rows when
 * the author wrote none.
 */
export function calendarParts(root: string, rootHooks?: PartHooks, field = true) {
  const tag = (part: string) => `${root}-${part}`
  const gridTags = Object.keys(GRID_UNITS).map(tag).join(',')
  const make = (
    owner: Element,
    part: string,
    native?: string,
    attributes?: Record<string, string>,
  ) => makePart(owner, tag(part), native, attributes)
  const gridOf = (host: Element) => host.parentElement?.closest(gridTags) ?? null
  const cellOf = (host: Element) => host.parentElement?.closest(tag('cell')) ?? null
  const rootOf = (host: Element) => host.closest([root, ...PICKER_CALENDARS].join(','))

  /** The rows of `table`: its cells kept by value, its sections and rows by position. */
  function render(table: Element, unit: CalendarUnit, rows: GridRows) {
    const pool = new Map<string, Element>()
    for (const cell of table.querySelectorAll(tag('cell')))
      pool.set(cell.getAttribute(CELL_KEY[unit]) ?? '', cell)
    let header =
      table.firstElementChild?.localName === tag('grid-header') ? table.firstElementChild : null
    const weekdays = rows.header
    if (weekdays) {
      if (!header) table.prepend((header = make(table, 'grid-header', 'thead')))
      const line =
        inner(header).firstElementChild ?? inner(header).appendChild(make(header, 'grid-row', 'tr'))
      fill(line, weekdays.length, (index) => {
        const weekday = String(weekdays[index])
        const cell = inner(line).children[index] ?? make(line, 'header-cell', 'th', { weekday })
        if (cell.getAttribute('weekday') !== weekday) cell.setAttribute('weekday', weekday)
        return cell
      })
    } else header?.remove()
    let body =
      table.lastElementChild?.localName === tag('grid-body') ? table.lastElementChild : null
    if (!body) table.append((body = make(table, 'grid-body', 'tbody')))
    fill(body, rows.rows.length, (index) => {
      const row = inner(body).children[index] ?? make(body, 'grid-row', 'tr')
      const values = rows.rows[index]
      fill(row, values.length, (at) => {
        const value = values[at]
        const cell = pool.get(value) ?? make(row, 'cell', 'td', { [CELL_KEY[unit]]: value })
        pool.delete(value)
        if (!cell.firstElementChild!.firstElementChild)
          inner(cell).append(make(cell, VALUE_PART[unit]))
        return cell
      })
      return row
    })
  }

  const gridHooks = (unit: CalendarUnit): PartHooks => ({
    bind(_, instance, { host }) {
      const offset = () => Number((host as { offset?: number }).offset ?? 0)
      const view = () => modelOf(instance)
      const table = () => host.firstElementChild
      let last = ''
      const update = () => {
        if (instance.destroyed || !host.isConnected) return
        const model = view()
        const month =
          unit === 'day' && isCalendarViewShown(model, unit)
            ? getCalendarGridData(model, offset()).month
            : ''
        const before = grids.get(host)
        grids.set(host, { unit, month })
        if (before && before.month !== month) notify(host)
        const own = table()
        const rows = own && ownContent(own) ? rowsOf(model, unit, offset()) : null
        const next = JSON.stringify(rows)
        if (!rows) return
        if (next !== last || !own!.firstElementChild) render(own!, unit, rows)
        last = next
      }
      let siblings = updaters.get(instance)
      if (!siblings) updaters.set(instance, (siblings = new Set()))
      siblings.add(update)
      // Every grid of the calendar renders before the focus moves, which may be into another one.
      const updateAll = () => {
        for (const each of updaters.get(instance)!) each()
        ;(instance.api as CalendarApi).controller.flushFocus()
      }
      updateAll()
      let first = true
      // At once, so a keyboard move into another page finds its cells when the root flushes focus.
      const stop = instance.watch((tracker) => {
        modelOf(instance.view(tracker))
        if (first) first = false
        else updateAll()
      })
      return () => {
        siblings.delete(update)
        stop()
        for (const child of Array.from(table()?.children ?? [])) if (made.has(child)) child.remove()
      }
    },
  })

  /** A Cell's grid unit and month, from the grid around it. */
  const gridProps = (host: Element) => {
    const grid = gridOf(host)
    const unit = grid
      ? GRID_UNITS[grid.localName.slice(root.length + 1) as keyof typeof GRID_UNITS]
      : undefined
    let month = grid && grids.get(grid)?.month
    if (grid && month === undefined && unit === 'day') {
      const instance = instanceOf(rootOf(host)!)
      if (instance)
        month = getCalendarGridData(
          modelOf(instance),
          Number((grid as { offset?: number }).offset ?? 0),
        ).month
    }
    return { gridUnit: unit, gridMonth: month ?? '' }
  }
  const cellValue = (cell: Element | null) => {
    if (!cell) return null
    const grid = gridOf(cell)
    const unit = grid
      ? GRID_UNITS[grid.localName.slice(root.length + 1) as keyof typeof GRID_UNITS]
      : undefined
    return resolveCalendarCellUnit(
      {
        date: cell.getAttribute('date') ?? undefined,
        month: cell.getAttribute('month') ?? undefined,
        year: cell.getAttribute('year') ?? undefined,
      },
      unit,
      undefined,
      false,
    )
  }
  /** A Day, Month or Year: its Cell's value, read again when the Cell's changes, and its text. */
  const valueHooks = (read: (cell: Element | null) => Props, text: PartHooks): PartHooks => ({
    options: (host) => read(cellOf(host)),
    bind(element, instance, part) {
      const stops = [follow(cellOf(part.host), part.refresh), text.bind!(element, instance, part)]
      return () => {
        for (const stop of stops) stop?.()
      }
    },
  })
  const periodHooks = (unit: 'month' | 'year') =>
    valueHooks(
      (cell) => {
        const resolved = cellValue(cell)
        return { cellUnit: resolved?.unit, cellValue: resolved?.value }
      },
      fallbackText(({ state, options }, host) => {
        const cell = cellValue(cellOf(host))
        return cell?.unit === unit
          ? getCalendarPeriodText(modelOf({ state, options }).locale, unit, cell.value)
          : null
      }),
    )
  // An outside day another visible month shows is empty, as the five render no Day there.
  const dayText = fallbackText((view, host) => {
    const element = cellOf(host)
    const cell = cellValue(element)
    if (cell?.unit !== 'day') return null
    const model = modelOf(view)
    const date = cell.value as DateString
    return getCalendarDayState(model, date, gridProps(element!).gridMonth).hidden
      ? null
      : formatDayNumber(model.locale, parseDate(date)?.day ?? 0)
  })

  const group: PartHooks = field
    ? groupRoot(CalendarFieldLink, { legend: true, scoped: false, groupField: true })
    : { groupField: true }
  const parts: NonNullable<DefineOptions['parts']> = {
    root: {
      ...group,
      ...rootHooks,
      options: (host) => ({
        direction: isRtl(host) ? 'rtl' : 'ltr',
        ...changeEvents(host, CHANGES),
        ...rootHooks?.options?.(host),
      }),
      bind(element, instance, own) {
        const stops = [
          group.bind?.(element, instance, own),
          rootHooks?.bind?.(element, instance, own),
          addStatus(own.host, tag('status'), 'after'),
        ]
        return () => {
          for (const stop of stops.reverse()) stop?.()
        }
      },
    },
    heading: {
      attrs: (attrs) => ({ ...attrs, role: 'heading', 'aria-level': '2' }),
      bind: fallbackText((view, host) =>
        getCalendarHeadingLabel(modelOf(view), Number((host as { offset?: number }).offset ?? 0)),
      ).bind,
    },
    grid: gridHooks('day'),
    monthGrid: gridHooks('month'),
    yearGrid: gridHooks('year'),
    headerCell: {
      bind: fallbackText((view, host) =>
        getWeekdayName(
          modelOf(view).locale,
          Number((host as { weekday?: number }).weekday ?? 0),
          'short',
        ),
      ).bind,
    },
    cell: {
      options(host) {
        const value = ['date', 'month', 'year'].map((name) => host.getAttribute(name)).join()
        if (cellValues.has(host) && cellValues.get(host) !== value)
          queueMicrotask(() => notify(host))
        cellValues.set(host, value)
        return gridProps(host)
      },
      bind: (_, __, { host, refresh }) => follow(gridOf(host), refresh),
    },
    day: valueHooks(
      (cell) => ({
        date: cellValue(cell)?.value,
        gridMonth: cell ? gridProps(cell).gridMonth : '',
      }),
      dayText,
    ),
    month: periodHooks('month'),
    year: periodHooks('year'),
    status: {
      rootOf: (host) => host.previousElementSibling,
      bind: fallbackText((view) => calendarStatus(view.state, view.options) || null).bind,
    },
  }
  return parts
}

/** One entry per selected value under the name (`multiple`), while the root is enabled. */
function entries(instance: AnyInstance) {
  const inputs = calendarHiddenInputs(instance.state, instance.options)
  const disabled = (instance.options as { disabled?: boolean }).disabled
  return disabled ? [] : inputs.entries.map((entry) => [entry.name, entry.value] as const)
}

/** The hidden inputs the Field validates and the form submits, with no input in the page. */
export class CalendarForm extends listForm({
  slots: ['hiddenInput', 'endInput'],
  main: 'hiddenInput',
  entries,
}) {
  static override resetKeys = ['view']
  static override hidden = ['hiddenInput', 'endInput', 'entry']

  protected override also(cleanups: (() => void)[]) {
    super.also(cleanups)
    cleanups.push(
      this.instance.watch((tracker) => {
        const { state, options } = this.instance.view(tracker)
        calendarHiddenInputs(state, options)
        void (options as { disabled?: boolean }).disabled
        queueMicrotask(() => this.syncForm())
      }),
    )
  }
}

/** The elements of a calendar primitive, `hamur-<name>` and its parts. */
export function defineCalendarParts<P extends Primitive>(
  primitive: P,
  tags: typeof calendarTags,
  rootHooks?: PartHooks,
): Elements<P, typeof calendarTags> {
  const root = `${ELEMENT_PREFIX}-${primitive.name}`
  return defineParts(primitive, tags, {
    form: CalendarForm,
    formAssociated: true,
    roots: PICKER_CALENDARS,
    parts: calendarParts(root, rootHooks),
  }) as never
}

/**
 * A picker's Calendar, `name`: a root of `primitive` that the calendar parts inside it bind to,
 * with its status region. It takes no part in the Field or the form: the picker's control does.
 */
export function definePickerCalendar(primitive: Primitive, name: string, rootHooks: PartHooks) {
  return defineParts(
    primitive,
    { root: 'div', status: 'span' },
    { names: { root: name, parts: name }, parts: calendarParts(name, rootHooks, false) },
  ).Root
}

/** A single-value calendar's root: its `value` attribute is the date, month or year it starts on. */
const startValue = valueAttribute('defaultValue')
export const singleValueRoot: PartHooks = {
  options: (host) => (host.hasAttribute('multiple') ? {} : startValue(host)),
}
