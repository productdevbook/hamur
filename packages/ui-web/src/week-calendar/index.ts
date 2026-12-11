import {
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
} from '@hamur/ui-core'
import type { WeekCalendarGrid } from '@hamur/ui-core'
import {
  WeekCalendarFieldLink,
  getWeekCalendarDayLabel,
  getWeekCalendarGridData,
  getWeekCalendarHeadingLabel,
  getWeekCalendarWeekNumberLabel,
  getWeekCalendarWeekdayLabel,
  weekCalendarModel,
  weekCalendarPrimitive,
  weekCalendarStatus,
  weekCalendarTags,
} from '@hamur/ui-dom/week-calendar'
import type { WeekCalendarApi } from '@hamur/ui-dom/week-calendar'
import { follow, inner, makePart, notify, ownContent } from '../internals/calendar'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { groupRoot, isRtl } from '../internals/field'
import { listForm } from '../internals/list-form'
import { valueAttribute } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-week-calendar`
const startValue = valueAttribute('defaultValue')
const tag = (part: string) => `${ROOT}-${part}`
const modelOf = (view: { state: unknown; options: unknown }) =>
  weekCalendarModel(view.state, view.options)

/** Each Grid's month, which the Rows, Cells and Days inside it read. */
const months = new WeakMap<Element, string>()
const gridOf = (host: Element) => host.parentElement?.closest(tag('grid')) ?? null
const rowOf = (host: Element) => host.parentElement?.closest(tag('row')) ?? null
const cellOf = (host: Element) => host.parentElement?.closest(tag('cell')) ?? null
const gridMonth = (host: Element) => {
  const grid = gridOf(host)
  return grid ? months.get(grid) : undefined
}
const rowValue = (host: Element) => rowOf(host)?.getAttribute('value') ?? undefined

/** A part that reads the Grid's month: it reads its options again when the month changes. */
const inGrid = (
  options: (host: Element) => Record<string, unknown>,
  text?: PartHooks,
): PartHooks => ({
  options,
  bind(element, instance, part) {
    const stops = [follow(gridOf(part.host), part.refresh), text?.bind?.(element, instance, part)]
    return () => {
      for (const stop of stops) stop?.()
    }
  },
})

/** The Grid's own rows: a header of weekdays, then one Row per week, kept by its first day. */
function render(table: Element, data: WeekCalendarGrid) {
  let header = table.firstElementChild
  if (header?.localName !== tag('grid-header'))
    table.prepend((header = makePart(table, tag('grid-header'), 'thead')))
  const line =
    inner(header).firstElementChild ??
    inner(header).appendChild(makePart(header, tag('grid-row'), 'tr'))
  const cells = inner(line)
  if (cells.firstElementChild?.localName !== tag('week-number-header-cell'))
    cells.prepend(makePart(line, tag('week-number-header-cell'), 'th'))
  data.weekdays.forEach(({ index }, at) => {
    const cell = cells.children[at + 1]
    if (!cell) cells.append(makePart(line, tag('header-cell'), 'th', { weekday: String(index) }))
    else if (cell.getAttribute('weekday') !== String(index))
      cell.setAttribute('weekday', String(index))
  })
  while (cells.children.length > data.weekdays.length + 1) cells.lastElementChild!.remove()
  let body = table.lastElementChild
  if (body?.localName !== tag('grid-body'))
    table.append((body = makePart(table, tag('grid-body'), 'tbody')))
  const box = inner(body)
  const rows = new Map([...box.children].map((row) => [row.getAttribute('value'), row]))
  data.weeks.forEach(({ week, days }, at) => {
    let row = rows.get(week.start)
    if (!row) {
      row = makePart(box, tag('row'), 'tr', { value: week.start })
      inner(row).append(makePart(row, tag('week-number'), 'th'))
      for (const { date } of days) {
        const cell = makePart(row, tag('cell'), 'td', { date })
        inner(cell).append(makePart(cell, tag('day')))
        inner(row).append(cell)
      }
    }
    if (box.children[at] !== row) box.insertBefore(row, box.children[at] ?? null)
  })
  while (box.children.length > data.weeks.length) box.lastElementChild!.remove()
}

/** The Grid: its month for the parts inside it, and its own rows when the author wrote none. */
const grid: PartHooks = {
  bind(_, instance, { host }) {
    let last = ''
    const update = () => {
      if (instance.destroyed || !host.isConnected) return
      const data = getWeekCalendarGridData(modelOf(instance))
      const before = months.get(host)
      months.set(host, data.month)
      if (before !== undefined && before !== data.month) notify(host)
      const table = host.firstElementChild
      if (!table || !ownContent(table)) return
      const next = JSON.stringify([data.weekdays, data.weeks.map(({ week }) => week.start)])
      if (next !== last || !table.firstElementChild) render(table, data)
      last = next
      ;(instance.api as WeekCalendarApi).controller.flushFocus()
    }
    update()
    let first = true
    // At once, so a keyboard move into another month finds its rows when the root flushes focus.
    const stop = instance.watch((tracker) => {
      modelOf(instance.view(tracker))
      if (first) first = false
      else update()
    })
    return () => stop()
  },
}

const group = groupRoot(WeekCalendarFieldLink, { legend: true, scoped: false, groupField: true })

const parts: Elements<typeof weekCalendarPrimitive, typeof weekCalendarTags> = defineParts(
  weekCalendarPrimitive,
  weekCalendarTags,
  {
    form: listForm({ slots: ['hiddenInput'], main: 'hiddenInput' }),
    formAssociated: true,
    // WeekPicker's Calendar is a root of these parts too.
    roots: [`${ELEMENT_PREFIX}-week-picker-calendar`],
    parts: {
      // The Root is its Field's control through its link; the status region is its last child.
      root: {
        ...group,
        options: (host) => ({
          direction: isRtl(host) ? 'rtl' : 'ltr',
          ...changeEvents(host, ['visibleMonth', 'highlight']),
          ...startValue(host),
        }),
        bind(element, instance, own) {
          const stop = group.bind!(element, instance, own)
          const unstatus = addStatus(own.host, tag('status'), 'append')
          return () => {
            unstatus()
            stop?.()
          }
        },
      },
      heading: {
        attrs: (attrs) => ({ ...attrs, role: 'heading', 'aria-level': '2' }),
        bind: fallbackText((view) => getWeekCalendarHeadingLabel(modelOf(view))).bind,
      },
      grid,
      headerCell: {
        bind: fallbackText((view, host) =>
          getWeekCalendarWeekdayLabel(
            modelOf(view),
            Number((host as { weekday?: number }).weekday ?? 0),
          ),
        ).bind,
      },
      row: inGrid((host) => ({ gridMonth: gridMonth(host) })),
      weekNumber: inGrid(
        (host) => ({ rowValue: rowValue(host) }),
        fallbackText(
          (view, host) => getWeekCalendarWeekNumberLabel(modelOf(view), rowValue(host)) ?? null,
        ),
      ),
      cell: inGrid((host) => ({ gridMonth: gridMonth(host), rowValue: rowValue(host) })),
      day: inGrid(
        (host) => ({
          date: cellOf(host)?.getAttribute('date') ?? undefined,
          gridMonth: gridMonth(host),
          rowValue: rowValue(host),
        }),
        fallbackText((view, host) => {
          const date = cellOf(host)?.getAttribute('date')
          return date ? getWeekCalendarDayLabel(modelOf(view), date) : null
        }),
      ),
      status: fallbackText((view) => weekCalendarStatus(view.state, view.options) || null),
    },
  },
)

/**
 * A month grid whose rows are weeks, one chosen at a time: `<hamur-week-calendar>` around its
 * Previous and Next buttons, Heading and Grid. The value is the week's first day,
 * `2026-11-08`. Form-associated: the form gets it under its `name`.
 */
export const WeekCalendar: Pick<
  typeof parts,
  | 'Root'
  | 'PrevButton'
  | 'NextButton'
  | 'Heading'
  | 'Grid'
  | 'GridHeader'
  | 'GridRow'
  | 'WeekNumberHeaderCell'
  | 'HeaderCell'
  | 'GridBody'
  | 'Row'
  | 'WeekNumber'
  | 'Cell'
  | 'Day'
> & {
  ISO_WEEK_RULE: typeof ISO_WEEK_RULE
  formatWeekString: typeof formatWeekString
  getWeekOfDate: typeof getWeekOfDate
  getWeekRule: typeof getWeekRule
  getWeekStart: typeof getWeekStart
  getWeeksInWeekYear: typeof getWeeksInWeekYear
  parseWeekString: typeof parseWeekString
} = {
  Root: parts.Root,
  PrevButton: parts.PrevButton,
  NextButton: parts.NextButton,
  Heading: parts.Heading,
  Grid: parts.Grid,
  GridHeader: parts.GridHeader,
  GridRow: parts.GridRow,
  WeekNumberHeaderCell: parts.WeekNumberHeaderCell,
  HeaderCell: parts.HeaderCell,
  GridBody: parts.GridBody,
  Row: parts.Row,
  WeekNumber: parts.WeekNumber,
  Cell: parts.Cell,
  Day: parts.Day,
  ISO_WEEK_RULE,
  formatWeekString,
  getWeekOfDate,
  getWeekRule,
  getWeekStart,
  getWeeksInWeekYear,
  parseWeekString,
}
