import {
  formatDayNumber,
  getCalendarDayState,
  getCalendarPeriodText,
  getWeekdayName,
  parseDate,
} from '@hamur/ui-core'
import type { DateString } from '@hamur/ui-core'
import {
  calendarModel,
  calendarStatus,
  calendarTags,
  getCalendarGridData,
  getCalendarHeadingLabel,
  getCalendarMonthGridData,
  getCalendarYearGridData,
} from '@hamur/ui-dom/calendar-primitive'
import { calendarPrimitive } from '@hamur/ui-dom/calendar-primitive'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import {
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
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  attributesOf,
  authoredOf,
  nameOf,
  optionNames,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/calendar/index'
import '../../src/range-calendar/index'
import '../../src/month-calendar/index'
import '../../src/month-range-calendar/index'
import '../../src/year-calendar/index'
import '../../src/year-range-calendar/index'
import '../../src/week-calendar/index'

type Props = Record<string, unknown>
export type Unit = 'day' | 'month' | 'year'

const NOOP = () => {}
const HIDDEN = ['hiddenInput', 'endInput', 'entry']
const WRAPPED = /^(?:button|table|thead|tbody|tr|th|td)$/

const without = (tags: Record<string, string>, slots: readonly string[]) =>
  Object.fromEntries(Object.entries(tags).filter(([slot]) => !slots.includes(slot)))

/** The authored attributes but `aria-label`, which the five write on the part too. */
const named = (target: Primitive) =>
  [...optionNames(target), ...slotPropNames(target)].filter((name) => name !== 'aria-label')

/** A part's element: its attributes on the native element it wraps, else on itself. */
function partOf(
  instance: AnyInstance,
  names: (slot: string) => string,
  tags: Record<string, string>,
) {
  return (slot: string, props: Props = {}, inner = '', authored = '') => {
    const evaluated = instance.part(slot as never, props as never).evaluate(props as never)
    if (!evaluated.present) return ''
    const attrs = attributesOf(instance, slot, props)
    const own = authored ? ` ${authored}` : ''
    const tag = tags[slot]
    return WRAPPED.test(tag)
      ? `<${names(slot)}${own}><${tag}${attrs ? ` ${attrs}` : ''}>${inner}</${tag}></${names(slot)}>`
      : `<${names(slot)}${own} ${attrs}>${inner}</${names(slot)}>`
  }
}

const offsetOf = (offset: number) => (offset ? `offset="${offset}"` : '')

/** A WeekCalendar's options for the state, a value with its callback. */
const weekOptions = (props: Props) => ({
  locale: 'en-US',
  today: '2026-11-11',
  ...props,
  onValueChange: 'value' in props ? NOOP : undefined,
})

/** The root's options for the state: a `multiple` value in an array, a value with its callback. */
const optionsOf = (props: Props) => {
  const listed = (value: unknown) => (props.multiple && value != null ? [value] : value)
  return {
    locale: 'en-US',
    today: '2026-11-07',
    ...props,
    onValueChange: 'value' in props ? NOOP : undefined,
    ...('value' in props
      ? { value: listed(props.value) }
      : { defaultValue: listed(props.defaultValue) }),
  }
}

/**
 * The children of a calendar root of `unit` with `count` pages: Previous and Next, a Heading per
 * page, the ViewTrigger (not in a year calendar) and the grid of each view it shows, each Cell
 * with its Day, Month or Year, as the neutral builder writes them.
 */
export function calendarChildren(
  instance: AnyInstance,
  names: (slot: string) => string,
  tags: Record<string, string>,
  unit: Unit,
  count: number,
) {
  const at = partOf(instance, names, tags)
  const model = calendarModel(instance.state, instance.options)
  const pages = Array.from({ length: count }, (__, offset) => offset)
  const period = (slot: 'month' | 'year', value: string) =>
    at(
      'cell',
      { [slot]: value, gridUnit: slot, gridMonth: '' },
      at(
        slot,
        { cellUnit: slot, cellValue: value },
        getCalendarPeriodText(model.locale, slot, value),
      ),
      `${slot}="${value}"`,
    )
  const body = (rows: string[][], slot: 'month' | 'year') =>
    at(
      'gridBody',
      {},
      rows
        .map((row) => at('gridRow', {}, row.map((value) => period(slot, value)).join('')))
        .join(''),
    )
  const days = (offset: number) => {
    const grid = getCalendarGridData(model, offset)
    const header = at(
      'gridHeader',
      {},
      at(
        'gridRow',
        {},
        grid.weekdays
          .map(({ index }) =>
            at(
              'headerCell',
              { weekday: index },
              getWeekdayName(model.locale, index, 'short'),
              `weekday="${index}"`,
            ),
          )
          .join(''),
      ),
    )
    const weeks = grid.weeks.map((week) =>
      at(
        'gridRow',
        {},
        week
          .map(({ date }) => {
            const hidden = getCalendarDayState(model, date as DateString, grid.month).hidden
            return at(
              'cell',
              { date, gridUnit: 'day', gridMonth: grid.month },
              at(
                'day',
                { date, gridMonth: grid.month },
                hidden ? '' : formatDayNumber(model.locale, parseDate(date)?.day ?? 0),
              ),
              `date="${date}"`,
            )
          })
          .join(''),
      ),
    )
    return at('grid', { offset }, header + at('gridBody', {}, weeks.join('')), offsetOf(offset))
  }
  const months = (offset: number) =>
    at(
      'monthGrid',
      { offset },
      body(
        getCalendarMonthGridData(model, offset).rows.map((row) => row.map((entry) => entry.month)),
        'month',
      ),
      offsetOf(offset),
    )
  const years = (offset: number) =>
    at(
      'yearGrid',
      { offset },
      body(
        getCalendarYearGridData(model, offset).rows.map((row) => row.map((entry) => entry.year)),
        'year',
      ),
      offsetOf(offset),
    )
  return (
    at('prevButton') +
    at('nextButton') +
    pages
      .map((offset) =>
        at('heading', { offset }, getCalendarHeadingLabel(model, offset), offsetOf(offset)),
      )
      .join('') +
    (unit === 'year' ? '' : at('viewTrigger')) +
    (unit === 'day' ? pages.map(days).join('') : '') +
    (unit === 'year' ? '' : unit === 'day' ? months(0) : pages.map(months).join('')) +
    (unit === 'month' ? pages.map(years).join('') : years(0))
  )
}

/**
 * A calendar of `unit`: Previous and Next, a Heading per visible page, the ViewTrigger (not in a
 * year calendar) and the grid of each view it shows, each Cell with its Day, Month or Year, then
 * the status region after the root, as the neutral builder writes it.
 */
function calendar(target: Primitive, label: string, unit: Unit): WebBuilder {
  const tags = without(calendarTags as Record<string, string>, HIDDEN)
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: named(target),
    rootOptions: optionsOf,
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, optionsOf(props)).properties,
    }),
    markup({ field: _, ...props }) {
      const own = optionsOf(props)
      const instance = serverInstance(target, own)
      const at = partOf(instance, names, tags)
      const children = calendarChildren(
        instance,
        names,
        tags,
        unit,
        Number(props.visibleMonths ?? props.visibleYears ?? 1),
      )
      const root = `<${names('root')} ${authoredOf(target, own).attributes} aria-label="${label}" ${attributesOf(
        instance,
        'root',
      )}>${children}</${names('root')}>`
      const html = root + at('status', {}, calendarStatus(instance.state, instance.options))
      instance.destroy()
      return html
    },
  }
}

/** The children of a WeekCalendar root: Previous and Next, the Heading, the Grid with its week numbers and the status region. */
export function weekCalendarChildren(
  instance: AnyInstance,
  names: (slot: string) => string,
  tags: Record<string, string>,
) {
  const at = partOf(instance, names, tags)
  const model = weekCalendarModel(instance.state, instance.options)
  const grid = getWeekCalendarGridData(model)
  const header = at(
    'gridHeader',
    {},
    at(
      'gridRow',
      {},
      at('weekNumberHeaderCell', {}, 'Wk') +
        grid.weekdays
          .map(({ index }) =>
            at(
              'headerCell',
              { weekday: index },
              getWeekCalendarWeekdayLabel(model, index),
              `weekday="${index}"`,
            ),
          )
          .join(''),
    ),
  )
  const rows = grid.weeks.map(({ week, days }) =>
    at(
      'row',
      { value: week.start, gridMonth: grid.month },
      at(
        'weekNumber',
        { rowValue: week.start },
        getWeekCalendarWeekNumberLabel(model, week.start) ?? '',
      ) +
        days
          .map(({ date }) =>
            at(
              'cell',
              { date, gridMonth: grid.month, rowValue: week.start },
              at(
                'day',
                { date, gridMonth: grid.month, rowValue: week.start },
                getWeekCalendarDayLabel(model, date),
              ),
              `date="${date}"`,
            ),
          )
          .join(''),
      `value="${week.start}"`,
    ),
  )
  return (
    at('prevButton') +
    at('nextButton') +
    at('heading', {}, getWeekCalendarHeadingLabel(model)) +
    at('grid', {}, header + at('gridBody', {}, rows.join(''))) +
    at('status', {}, weekCalendarStatus(instance.state, instance.options))
  )
}

/** A WeekCalendar: Previous and Next, the Heading and the Grid with its week numbers, as the neutral builder writes it. */
function weekCalendar(): WebBuilder {
  const target = weekCalendarPrimitive as unknown as Primitive
  const tags = without(weekCalendarTags as Record<string, string>, ['hiddenInput'])
  const names = nameOf(target.name)
  return {
    tags,
    nameOf: names,
    authored: named(target),
    properties: ({ field: _, ...props }) => ({
      [names('root')]: authoredOf(target, weekOptions(props)).properties,
    }),
    markup({ field: _, ...props }) {
      const own = weekOptions(props)
      const instance = serverInstance(target, own)
      const children = weekCalendarChildren(instance, names, tags)
      const html = `<${names('root')} ${authoredOf(target, own).attributes} aria-label="Week" ${attributesOf(
        instance,
        'root',
      )}>${children}</${names('root')}>`
      instance.destroy()
      return html
    },
  }
}

export function calendarsBuilders(): Record<string, WebBuilder> {
  return {
    calendar: calendar(calendarPrimitive as unknown as Primitive, 'Date', 'day'),
    'range-calendar': calendar(rangeCalendarPrimitive as unknown as Primitive, 'Stay', 'day'),
    'month-calendar': calendar(monthCalendarPrimitive as unknown as Primitive, 'Period', 'month'),
    'month-range-calendar': calendar(
      monthRangeCalendarPrimitive as unknown as Primitive,
      'Period',
      'month',
    ),
    'year-calendar': calendar(yearCalendarPrimitive as unknown as Primitive, 'Year', 'year'),
    'year-range-calendar': calendar(
      yearRangeCalendarPrimitive as unknown as Primitive,
      'Years',
      'year',
    ),
    'week-calendar': weekCalendar(),
  }
}
