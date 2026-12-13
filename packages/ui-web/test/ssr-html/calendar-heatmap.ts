import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  calendarHeatmapPrimitive,
  calendarHeatmapStatus,
  calendarHeatmapTags,
  calendarHeatmapTree,
  getCalendarHeatmapGridData,
  getCalendarHeatmapLevelLabel,
  getCalendarHeatmapMonthLabel,
  getCalendarHeatmapWeekdayLabel,
} from '@hamur/ui-dom/calendar-heatmap'
import { attributesOf, authoredOf, nameOf, optionNames, serverInstance, slotPropNames } from './builders'
import type { WebBuilder } from './builders'
import '../../src/calendar-heatmap/index'

const ROOT = calendarHeatmapPrimitive as unknown as Primitive
const NOOP = () => {}
const WRAPPED = /^(?:table|thead|tbody|tr|th|td)$/

/** A part's element: its attributes on the native table element it wraps, else on itself. */
function partOf(instance: AnyInstance, names: (slot: string) => string, tags: Record<string, string>) {
  return (slot: string, props: Record<string, unknown> = {}, inner = '') => {
    if (!instance.part(slot as never, props as never).evaluate(props as never).present) return ''
    const attrs = attributesOf(instance, slot, props)
    const own = Object.entries(props)
      .filter(([key]) => key !== 'key')
      .map(([key, value]) => ` ${key}="${value}"`)
      .join('')
    const tag = tags[slot]
    return WRAPPED.test(tag)
      ? `<${names(slot)}${own}><${tag}${attrs ? ` ${attrs}` : ''}>${inner}</${tag}></${names(slot)}>`
      : `<${names(slot)}${own} ${attrs}>${inner}</${names(slot)}>`
  }
}

/**
 * The tree of `calendarHeatmapTree`: the Viewport with the Grid's header and body, the Legend of
 * five levels and the ActiveDay, with the status region last while `selectionMode` is `'range'`.
 */
function calendarHeatmap(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = calendarHeatmapTags as Record<string, string>
  const given = calendarHeatmapTree.root.props as Record<string, unknown>
  const DATA = given.data
  const fixed = Object.fromEntries(Object.entries(given).filter(([key]) => key !== 'data'))
  const optionsOf = (props: Record<string, unknown>) => ({
    ...fixed,
    ...props,
    onValueChange: 'value' in props ? NOOP : undefined,
  })
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)],
    properties: (props) => ({
      [names('root')]: { ...authoredOf(ROOT, optionsOf(props)).properties, data: DATA },
    }),
    markup(props) {
      const options = { ...optionsOf(props), data: DATA }
      const instance = serverInstance(ROOT, options)
      const at = partOf(instance, names, tags)
      const view = instance.view(undefined)
      const state = view.state as never
      const opts = view.options as never
      const layout = getCalendarHeatmapGridData(state, opts)
      const month = (value: string) =>
        at('monthHeader', { month: value }, getCalendarHeatmapMonthLabel(state, opts, value))
      const weekday = (value: number) =>
        at('weekdayHeader', { weekday: value }, getCalendarHeatmapWeekdayLabel(state, opts, value))
      const header = at(
        'gridHeader',
        {},
        at(
          'gridRow',
          {},
          at('cornerCell', {}) +
            (layout.orientation === 'horizontal'
              ? layout.months.map((entry) => month(entry.month)).join('')
              : layout.weekdays.map((entry) => weekday(entry.weekday)).join('')),
        ),
      )
      const body = at(
        'gridBody',
        {},
        layout.rows
          .map((row) =>
            at(
              'gridRow',
              {},
              (row.weekday ? weekday(row.weekday.weekday) : '') +
                (row.month ? month(row.month.month) : '') +
                row.days.map((day) => at('cell', { date: day.date })).join(''),
            ),
          )
          .join(''),
      )
      const legend = at(
        'legend',
        {},
        [0, 1, 2, 3, 4]
          .map((level) =>
            at(
              'legendItem',
              { key: String(level), level },
              getCalendarHeatmapLevelLabel(state, opts, level),
            ),
          )
          .join(''),
      )
      const status = at('status', {}, calendarHeatmapStatus(state, opts))
      const root = names('root')
      const html = `<${root} ${authoredOf(ROOT, optionsOf(props)).attributes} ${attributesOf(
        instance,
        'root',
      )}>${
        at('viewport', {}, at('grid', {}, header + body)) + legend + at('activeDay', {}) + status
      }</${root}>`
      instance.destroy()
      return html
    },
  }
}

export const calendarHeatmapBuilders = (): Record<string, WebBuilder> => ({
  'calendar-heatmap': calendarHeatmap(),
})
