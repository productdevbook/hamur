import type { CalendarHeatmapLayout } from '@hamur/ui-core'
import {
  calendarHeatmapPrimitive,
  calendarHeatmapStatus,
  calendarHeatmapTags,
  getCalendarHeatmapActiveDayText,
  getCalendarHeatmapGridData,
  getCalendarHeatmapLevelLabel,
  getCalendarHeatmapMonthLabel,
  getCalendarHeatmapWeekdayLabel,
} from '@hamur/ui-dom/calendar-heatmap'
import { inner, makePart, ownContent } from '../internals/calendar'
import { addStatus } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { isRtl } from '../internals/field'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-calendar-heatmap`
const tag = (part: string) => `${ROOT}-${part}`
const attr = (host: HTMLElement, name: string) => host.getAttribute(name) ?? undefined

/** The Grid's own header and body from the layout, rendered again when the layout changes. */
function render(table: Element, layout: CalendarHeatmapLayout) {
  table.replaceChildren()
  const header = makePart(table, tag('grid-header'), 'thead')
  const line = makePart(header, tag('grid-row'), 'tr')
  inner(header).append(line)
  inner(line).append(makePart(line, tag('corner-cell'), 'td'))
  for (const month of layout.orientation === 'horizontal' ? layout.months : []) {
    inner(line).append(makePart(line, tag('month-header'), 'th', { month: month.month }))
  }
  for (const weekday of layout.orientation === 'vertical' ? layout.weekdays : []) {
    inner(line).append(
      makePart(line, tag('weekday-header'), 'th', { weekday: String(weekday.weekday) }),
    )
  }
  const body = makePart(table, tag('grid-body'), 'tbody')
  for (const row of layout.rows) {
    const tr = makePart(body, tag('grid-row'), 'tr')
    if (row.weekday) {
      inner(tr).append(
        makePart(tr, tag('weekday-header'), 'th', { weekday: String(row.weekday.weekday) }),
      )
    }
    if (row.month) {
      inner(tr).append(makePart(tr, tag('month-header'), 'th', { month: row.month.month }))
    }
    for (const day of row.days) inner(tr).append(makePart(tr, tag('cell'), 'td', { date: day.date }))
    inner(body).append(tr)
  }
  table.append(header, body)
}

/** The Grid renders its own header and body when the author wrote none. */
const grid: PartHooks = {
  bind(_, instance, { host }) {
    let last = ''
    return instance.watch((tracker) => {
      const view = instance.view(tracker)
      const layout = getCalendarHeatmapGridData(view.state, view.options)
      const table = host.firstElementChild
      if (instance.destroyed || !table || !ownContent(table)) return
      const next = JSON.stringify([
        layout.orientation,
        layout.weekdays.map((weekday) => weekday.weekday),
        layout.weeks.map((week) => week.start),
      ])
      if (next !== last || !table.firstElementChild) render(table, layout)
      last = next
    })
  },
}

const parts: Elements<typeof calendarHeatmapPrimitive, typeof calendarHeatmapTags> = defineParts(
  calendarHeatmapPrimitive,
  calendarHeatmapTags,
  {
    parts: {
      // The status region is the Root's last child.
      root: {
        options: (host) => ({
          direction: isRtl(host) ? 'rtl' : 'ltr',
          ...changeEvents(host, ['highlight']),
        }),
        bind(_, __, own) {
          return addStatus(own.host, tag('status'), 'append')
        },
      },
      grid,
      monthHeader: fallbackText((view, host) =>
        getCalendarHeatmapMonthLabel(view.state, view.options, attr(host, 'month')),
      ),
      weekdayHeader: fallbackText((view, host) => {
        const weekday = attr(host, 'weekday')
        return getCalendarHeatmapWeekdayLabel(
          view.state,
          view.options,
          weekday === undefined ? undefined : Number(weekday),
        )
      }),
      // Its level is its key, so each item has an id of its own that the Cells point to.
      legendItem: {
        options: (host) => ({ key: attr(host, 'level') }),
        ...fallbackText((view, host) => {
          const level = attr(host, 'level')
          return getCalendarHeatmapLevelLabel(
            view.state,
            view.options,
            level === undefined ? undefined : Number(level),
          )
        }),
      },
      activeDay: fallbackText((view) => getCalendarHeatmapActiveDayText(view.state, view.options)),
      status: fallbackText((view) => calendarHeatmapStatus(view.state, view.options) || null),
    },
  },
)

/**
 * A range of days in week columns, each day's value mapped to a level:
 * `<hamur-calendar-heatmap>` around its Viewport, Grid, Legend and ActiveDay. A Grid with no
 * content renders its own header and body.
 */
export const CalendarHeatmap: Pick<
  typeof parts,
  | 'Root'
  | 'Viewport'
  | 'Grid'
  | 'Caption'
  | 'GridHeader'
  | 'GridBody'
  | 'GridRow'
  | 'MonthHeader'
  | 'WeekdayHeader'
  | 'CornerCell'
  | 'Cell'
  | 'Legend'
  | 'LegendItem'
  | 'ActiveDay'
> = {
  Root: parts.Root,
  Viewport: parts.Viewport,
  Grid: parts.Grid,
  Caption: parts.Caption,
  GridHeader: parts.GridHeader,
  GridBody: parts.GridBody,
  GridRow: parts.GridRow,
  MonthHeader: parts.MonthHeader,
  WeekdayHeader: parts.WeekdayHeader,
  CornerCell: parts.CornerCell,
  Cell: parts.Cell,
  Legend: parts.Legend,
  LegendItem: parts.LegendItem,
  ActiveDay: parts.ActiveDay,
}
