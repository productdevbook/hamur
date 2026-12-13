import type { FieldSegment } from '@hamur/ui-core'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import { calendarPrimitive, calendarTags } from '@hamur/ui-dom/calendar-primitive'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { datePickerPrimitive } from '@hamur/ui-dom/date-picker'
import { dateRangePickerPrimitive } from '@hamur/ui-dom/date-range-picker'
import { monthCalendarPrimitive } from '@hamur/ui-dom/month-calendar'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import { monthPickerPrimitive } from '@hamur/ui-dom/month-picker'
import { monthRangeCalendarPrimitive } from '@hamur/ui-dom/month-range-calendar'
import { monthRangePickerPrimitive } from '@hamur/ui-dom/month-range-picker'
import {
  getPickerCalendarProps,
  getPickerFieldProps,
  getPickerPopupProps,
  getPickerTriggerProps,
  pickerTags,
  rangePickerTags,
} from '@hamur/ui-dom/picker-primitive'
import { popoverPrimitive, popoverTags } from '@hamur/ui-dom/popover'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { timePickerPrimitive, timePickerTags } from '@hamur/ui-dom/time-picker'
import {
  getTimePickerColumnView,
  getTimePickerColumns,
  getTimePickerListView,
} from '@hamur/ui-dom/time-picker-primitive'
import { timeRangePickerPrimitive } from '@hamur/ui-dom/time-range-picker'
import { rangeCalendarPrimitive } from '@hamur/ui-dom/range-calendar'
import { segmentFieldModel, segmentFieldTags } from '@hamur/ui-dom/segment-field'
import { weekCalendarPrimitive, weekCalendarTags } from '@hamur/ui-dom/week-calendar'
import {
  getWeekPickerCalendarProps,
  getWeekPickerCloseLabel,
  getWeekPickerPopupAttrs,
  getWeekPickerTriggerAttrs,
  getWeekPickerValueLabel,
  weekPickerModel,
  weekPickerPrimitive,
} from '@hamur/ui-dom/week-picker'
import { yearCalendarPrimitive } from '@hamur/ui-dom/year-calendar'
import { getSchedulerHeaderCellText } from '@hamur/ui-core'
import {
  schedulerAgendaOf,
  schedulerEventElementId,
  schedulerGridOf,
  schedulerHeadingText,
  schedulerModelOf,
  schedulerPrimitive,
  schedulerRowHeaderText,
  schedulerTags,
} from '@hamur/ui-dom/scheduler-primitive'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { yearPickerPrimitive } from '@hamur/ui-dom/year-picker'
import { yearRangeCalendarPrimitive } from '@hamur/ui-dom/year-range-calendar'
import { yearRangePickerPrimitive } from '@hamur/ui-dom/year-range-picker'
import { ELEMENT_PREFIX } from '../../src/internals/prefix'
import { authoredOf, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import { calendarChildren, weekCalendarChildren } from './calendars'
import type { Unit } from './calendars'
import '../../src/date-picker/index'
import '../../src/date-range-picker/index'
import '../../src/month-picker/index'
import '../../src/month-range-picker/index'
import '../../src/year-picker/index'
import '../../src/year-range-picker/index'
import '../../src/week-picker/index'
import '../../src/time-picker/index'
import '../../src/time-range-picker/index'
import '../../src/scheduler/index'

type Props = Record<string, unknown>

const NOOP = () => {}
const PRESETS: Record<Unit, string> = { day: '2026-11-01', month: '2026-01', year: '2020' }
const TODAY: Record<Unit, string> = { day: '2026-11-07', month: '2026-11', year: '2026-11-07' }
const WRAPPED = /^(?:button|a|input|table|thead|tbody|tr|th|td)$/

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** A slot's evaluated attributes, `hidden` for an absent part. */
export function attrsOf(instance: AnyInstance, slot: string, props: Props = {}): Props {
  const { attrs, present } = instance.part(slot as never, props as never).evaluate(props as never)
  return present ? { ...attrs } : { hidden: '' }
}

export const defined = (attrs: Props) =>
  Object.fromEntries(Object.entries(attrs).filter(([, value]) => value !== undefined))

/** Attributes as markup; an empty `style` is no attribute in the five. */
export const written = (attrs: Props) =>
  Object.entries(attrs)
    .filter(([, value]) => value !== undefined && value !== null && value !== false)
    .filter(([name, value]) => !(name === 'style' && value === ''))
    .map(([name, value]) =>
      value === '' || (value === true && !name.startsWith('aria-'))
        ? name
        : `${name}="${escape(String(value))}"`,
    )
    .join(' ')

/**
 * The element names and tags of a builder whose parts come from several primitives: each key is
 * a slot of the five's markup, named by the element the web template writes for it.
 */
export function namespace(entries: Record<string, readonly [name: string, tag: string]>) {
  const tags = Object.fromEntries(Object.entries(entries).map(([key, [, tag]]) => [key, tag]))
  const names = (key: string) => entries[key][0]
  /** A part's element: its attributes on the native element it wraps, else on itself. */
  const at = (key: string, attrs: Props, inner = '', own = '') => {
    const [name, tag] = entries[key]
    const authored = own ? ` ${own}` : ''
    const attributes = written(attrs)
    return WRAPPED.test(tag)
      ? `<${name}${authored}><${tag}${attributes ? ` ${attributes}` : ''}>${inner}</${tag}></${name}>`
      : `<${name}${authored}${attributes ? ` ${attributes}` : ''}>${inner}</${name}>`
  }
  return { tags, names, at }
}

export const popoverNames = (root: string) =>
  Object.fromEntries(
    (['trigger', 'portal', 'positioner', 'popup', 'close'] as const).map((slot) => [
      slot,
      [`${root}-${slot}`, popoverTags[slot]] as const,
    ]),
  )

/** The calendar parts' elements inside a picker Calendar: the five's markup names them by slot. */
const calendarNames = (component: string, tags: Record<string, string>, skip: string[]) =>
  Object.fromEntries(
    Object.entries(tags)
      .filter(([slot]) => !skip.includes(slot))
      .map(([slot, tag]) => [`calendar:${slot}`, [nameOf(component)(slot), tag] as const]),
  )

/** The state's options, a value with its callback (as the neutral builder writes them). */
const optionsOf = (props: Props, today: string) => ({
  locale: 'en-US',
  today,
  ...props,
  onValueChange: 'value' in props ? NOOP : undefined,
})

const FIELD_ONLY = ['kind', 'data-popup-open', 'data-type', 'isDateUnavailable']

/**
 * One of the six pickers as the neutral builder writes it (`pickerTree`): the Control (the single
 * Input, or a range's two Inputs around a Separator; the Clear and the Trigger), the Calendar and
 * two Presets inline with `inline`, and the Positioner with the Popup holding the Calendar, the
 * Presets and a Close, inside the Portal unless `inPlace`.
 */
function picker(
  target: Primitive,
  field: Primitive,
  calendar: Primitive,
  label: string,
  unit: Unit,
  range: boolean,
): WebBuilder {
  const root = `${ELEMENT_PREFIX}-${target.name}`
  const fieldParts = range ? `${root}-field` : root
  const space = namespace({
    root: [root, ''],
    ...(range
      ? {
          control: [`${root}-control`, rangePickerTags.control],
          separator: [`${root}-separator`, rangePickerTags.separator],
          clear: [`${root}-clear`, rangePickerTags.clear],
          field: [`${root}-input`, segmentFieldTags.root],
        }
      : {
          control: [`${root}-control`, segmentFieldTags.root],
          clear: [`${root}-clear`, segmentFieldTags.clear],
        }),
    input: [`${fieldParts}-input`, segmentFieldTags.input],
    segment: [`${fieldParts}-segment`, segmentFieldTags.segment],
    valueText: [`${fieldParts}-value-text`, segmentFieldTags.valueText],
    preset: [`${root}-preset`, pickerTags.preset],
    calendar: [`${root}-calendar`, 'div'],
    status: [`${root}-calendar-status`, 'span'],
    ...popoverNames(root),
    ...calendarNames('calendar', calendarTags as Record<string, string>, [
      'root',
      'status',
      'hiddenInput',
      'endInput',
      'entry',
    ]),
  })
  const calendarElements = (slot: string) => space.names(`calendar:${slot}`)
  const calendarSlotTags = Object.fromEntries(
    Object.entries(space.tags)
      .filter(([key]) => key.startsWith('calendar:'))
      .map(([key, tag]) => [key.slice('calendar:'.length), tag]),
  )
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: [root],
    authored: [...optionNames(target).filter((name) => name !== 'aria-label'), 'type'],
    properties: ({ field: _, inline: __, inPlace: ___, ...props }) => ({
      [root]: authoredOf(target, optionsOf(props, TODAY[unit])).properties,
    }),
    markup({ field: _, inline, inPlace, ...props }) {
      const own = optionsOf(props, TODAY[unit])
      const instance = serverInstance(target, own)
      const made: AnyInstance[] = [instance]
      const fieldOf = (type?: 'start' | 'end') => {
        const options = Object.fromEntries(
          Object.entries(getPickerFieldProps(instance, type)).filter(
            ([key]) => !FIELD_ONLY.includes(key),
          ),
        )
        const each = serverInstance(field, range ? options : { 'aria-label': label, ...options })
        made.push(each)
        const view = each.view(undefined)
        const model = segmentFieldModel(view.state, view.options)
        const segment = (one: FieldSegment) =>
          one.editable
            ? space.at('segment', attrsOf(each, 'segment', { segment: one }))
            : `<${space.names('segment')}>${`<span ${written(attrsOf(each, 'segment', { segment: one }))}>${escape(one.text)}</span>`}</${space.names('segment')}>`
        const input = space.at(
          'input',
          attrsOf(each, 'input'),
          model.segments.map(segment).join(''),
        )
        return {
          each,
          input,
          valueText: space.at('valueText', attrsOf(each, 'valueText'), escape(model.valueText)),
        }
      }
      const popover = serverInstance(popoverPrimitive as unknown as Primitive, {})
      made.push(popover)
      const { disabled, ...triggerProps } = getPickerTriggerProps(instance, undefined)
      const trigger = space.at('trigger', {
        ...attrsOf(popover, 'trigger', { disabled }),
        ...defined(triggerProps),
      })
      let control: string
      let after = ''
      if (range) {
        const start = fieldOf('start')
        const end = fieldOf('end')
        const inputOf = (type: 'start' | 'end', one: ReturnType<typeof fieldOf>) =>
          space.at(
            'field',
            { ...attrsOf(one.each, 'root'), 'data-type': type },
            one.input,
            `type="${type}"`,
          ) + one.valueText
        control = space.at(
          'control',
          { ...attrsOf(instance, 'control'), 'aria-label': label },
          inputOf('start', start) +
            space.at('separator', attrsOf(instance, 'separator'), '–') +
            inputOf('end', end) +
            space.at('clear', attrsOf(instance, 'clear')) +
            trigger,
        )
      } else {
        const one = fieldOf()
        control = space.at(
          'control',
          attrsOf(one.each, 'root'),
          one.input + space.at('clear', attrsOf(one.each, 'clear')) + trigger,
        )
        after = one.valueText
      }
      const calendarOf = () => {
        const {
          'aria-label': name,
          mode: _mode,
          unit: _unit,
          componentName: _component,
          ...options
        } = getPickerCalendarProps(instance, false)
        const each = serverInstance(calendar, options)
        made.push(each)
        return (
          space.at(
            'calendar',
            { ...attrsOf(each, 'root'), 'aria-label': name },
            calendarChildren(each, calendarElements, calendarSlotTags, unit, 1),
          ) + space.at('status', attrsOf(each, 'status'))
        )
      }
      const fixed = range ? { start: PRESETS[unit], end: PRESETS[unit] } : PRESETS[unit]
      const presets =
        space.at('preset', attrsOf(instance, 'preset', { value: fixed }), 'Fixed') +
        space.at(
          'preset',
          attrsOf(instance, 'preset', { value: (today: string) => today }),
          'Today',
        )
      const popupLabel = getPickerPopupProps(instance, {})['aria-label']
      const positioner = space.at(
        'positioner',
        attrsOf(popover, 'positioner'),
        space.at(
          'popup',
          { ...attrsOf(popover, 'popup'), 'aria-label': popupLabel },
          calendarOf() + presets + space.at('close', attrsOf(popover, 'close'), 'Done'),
        ),
      )
      const html = `<${root} ${authoredOf(target, own).attributes}>${control}${after}${
        inline ? calendarOf() + presets : ''
      }${inPlace ? positioner : space.at('portal', attrsOf(popover, 'portal'), positioner)}</${root}>`
      for (const each of made) each.destroy()
      return html
    },
  }
}

/** An element the time picker's own parts make themselves, which the upgrade adopts by `data-id`. */
const generated = (html: string, id: string) =>
  html.replace(/^(<[\w-]+)/, `$1 data-generated data-id="${escape(id)}"`)

/**
 * TimePicker and TimeRangePicker as the neutral builder writes them (`timePickerTreeOf`): the
 * Control as the pickers', and the Positioner with the Popup holding the List and the Columns
 * with the options they render, a Preset and a Close, inside the Portal unless `inPlace`.
 */
function timePicker(target: Primitive, label: string, range: boolean): WebBuilder {
  const root = `${ELEMENT_PREFIX}-${target.name}`
  const fieldParts = range ? `${root}-field` : root
  const tags = timePickerTags as Record<string, string>
  const space = namespace({
    root: [root, ''],
    ...(range
      ? {
          control: [`${root}-control`, rangePickerTags.control],
          separator: [`${root}-separator`, rangePickerTags.separator],
          clear: [`${root}-clear`, rangePickerTags.clear],
          field: [`${root}-input`, segmentFieldTags.root],
        }
      : {
          control: [`${root}-control`, segmentFieldTags.root],
          clear: [`${root}-clear`, segmentFieldTags.clear],
        }),
    input: [`${fieldParts}-input`, segmentFieldTags.input],
    segment: [`${fieldParts}-segment`, segmentFieldTags.segment],
    valueText: [`${fieldParts}-value-text`, segmentFieldTags.valueText],
    preset: [`${root}-preset`, pickerTags.preset],
    list: [`${root}-list`, tags.list],
    option: [`${root}-option`, tags.option],
    columns: [`${root}-columns`, tags.columns],
    column: [`${root}-column`, tags.column],
    ...popoverNames(root),
  })
  const presetValue = range ? { start: '09:00', end: '17:00' } : '12:00'
  const optionsOfTime = (props: Props) => ({
    locale: 'en-US',
    now: '09:00',
    ...props,
    onValueChange: 'value' in props ? NOOP : undefined,
  })
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: [root],
    authored: [
      ...optionNames(target).filter((name) => name !== 'aria-label'),
      'type',
      'data-generated',
      'data-id',
    ],
    properties: ({ field: _, inPlace: __, ...props }) => ({
      [root]: authoredOf(target, optionsOfTime(props)).properties,
      [`${root}-preset`]: { value: presetValue },
    }),
    markup({ field: _, inPlace, ...props }) {
      const own = optionsOfTime(props)
      const instance = serverInstance(target, own)
      const made: AnyInstance[] = [instance]
      const fieldOf = (type?: 'start' | 'end') => {
        const options = Object.fromEntries(
          Object.entries(getPickerFieldProps(instance, type)).filter(
            ([key]) => !FIELD_ONLY.includes(key),
          ),
        )
        const each = serverInstance(
          timeFieldPrimitive as unknown as Primitive,
          range ? options : { 'aria-label': label, ...options },
        )
        made.push(each)
        const view = each.view(undefined)
        const model = segmentFieldModel(view.state, view.options)
        const segment = (one: FieldSegment) =>
          one.editable
            ? space.at('segment', attrsOf(each, 'segment', { segment: one }))
            : `<${space.names('segment')}>${`<span ${written(attrsOf(each, 'segment', { segment: one }))}>${escape(one.text)}</span>`}</${space.names('segment')}>`
        return {
          each,
          input: space.at('input', attrsOf(each, 'input'), model.segments.map(segment).join('')),
          valueText: space.at('valueText', attrsOf(each, 'valueText'), escape(model.valueText)),
        }
      }
      const popover = serverInstance(popoverPrimitive as unknown as Primitive, {})
      made.push(popover)
      const { disabled, ...triggerProps } = getPickerTriggerProps(instance, undefined)
      const trigger = space.at('trigger', {
        ...attrsOf(popover, 'trigger', { disabled }),
        ...defined(triggerProps),
      })
      let control: string
      let after = ''
      if (range) {
        const start = fieldOf('start')
        const end = fieldOf('end')
        const inputOf = (type: 'start' | 'end', one: ReturnType<typeof fieldOf>) =>
          space.at(
            'field',
            { ...attrsOf(one.each, 'root'), 'data-type': type },
            one.input,
            `type="${type}"`,
          ) + one.valueText
        control = space.at(
          'control',
          { ...attrsOf(instance, 'control'), 'aria-label': label },
          inputOf('start', start) +
            space.at('separator', attrsOf(instance, 'separator'), '–') +
            inputOf('end', end) +
            space.at('clear', attrsOf(instance, 'clear')) +
            trigger,
        )
      } else {
        const one = fieldOf()
        control = space.at(
          'control',
          attrsOf(one.each, 'root'),
          one.input + space.at('clear', attrsOf(one.each, 'clear')) + trigger,
        )
        after = one.valueText
      }
      const [state, options] = Object.values(
        instance.view({ read: (cell: { get(): unknown }) => cell.get() } as never),
      ) as [never, never]
      const optionsHtml = (views: readonly { key: string; label: string }[]) =>
        views
          .map((option) =>
            generated(
              space.at('option', attrsOf(instance, 'option', { option }), escape(option.label)),
              option.key,
            ),
          )
          .join('')
      const list = space.at(
        'list',
        attrsOf(instance, 'list', {}),
        optionsHtml(getTimePickerListView(state, options).options),
      )
      const columns = space.at(
        'columns',
        attrsOf(instance, 'columns', {}),
        getTimePickerColumns(state, options)
          .map((type) =>
            generated(
              space.at(
                'column',
                attrsOf(instance, 'column', { type }),
                optionsHtml(getTimePickerColumnView(state, options, type).options),
              ),
              type,
            ),
          )
          .join(''),
      )
      const preset = space.at('preset', attrsOf(instance, 'preset', { value: presetValue }), 'Noon')
      const popupLabel = getPickerPopupProps(instance, {})['aria-label']
      const positioner = space.at(
        'positioner',
        attrsOf(popover, 'positioner'),
        space.at(
          'popup',
          { ...attrsOf(popover, 'popup'), 'aria-label': popupLabel },
          list + columns + preset + space.at('close', attrsOf(popover, 'close'), 'Done'),
        ),
      )
      const html = `<${root} ${authoredOf(target, own).attributes}>${control}${after}${
        inPlace ? positioner : space.at('portal', attrsOf(popover, 'portal'), positioner)
      }</${root}>`
      for (const each of made) each.destroy()
      return html
    },
  }
}

/** WeekPicker as the neutral builder writes it: the Trigger with its Value, the Calendar inline with `inline`, and the Positioner with the Popup holding the Calendar and a Close. */
function weekPicker(): WebBuilder {
  const target = weekPickerPrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-week-picker`
  const space = namespace({
    root: [root, ''],
    value: [`${root}-value`, 'span'],
    calendar: [`${root}-calendar`, 'div'],
    ...popoverNames(root),
    ...calendarNames('week-calendar', weekCalendarTags as Record<string, string>, [
      'root',
      'hiddenInput',
    ]),
  })
  const calendarSlotTags = Object.fromEntries(
    Object.entries(space.tags)
      .filter(([key]) => key.startsWith('calendar:'))
      .map(([key, tag]) => [key.slice('calendar:'.length), tag]),
  )
  return {
    tags: space.tags,
    nameOf: space.names,
    transparent: [root],
    authored: optionNames(target),
    properties: ({ field: _, inline: __, inPlace: ___, ...props }) => ({
      [root]: authoredOf(target, optionsOf(props, '2026-11-11')).properties,
    }),
    markup({ field: _, inline, inPlace, ...props }) {
      const own = optionsOf(props, '2026-11-11')
      const instance = serverInstance(target, own)
      const made: AnyInstance[] = [instance]
      const model = weekPickerModel(instance.state, instance.options)
      const popover = serverInstance(popoverPrimitive as unknown as Primitive, {})
      made.push(popover)
      const {
        disabled,
        id: _id,
        ...triggerAttrs
      } = getWeekPickerTriggerAttrs(instance, {
        'aria-label': 'Week',
      })
      const trigger = space.at(
        'trigger',
        {
          ...attrsOf(popover, 'trigger', { disabled }),
          ...defined(triggerAttrs),
          'aria-label': 'Week',
        },
        space.at(
          'value',
          attrsOf(instance, 'value'),
          escape(String(getWeekPickerValueLabel(model) ?? '')),
        ),
      )
      const calendarOf = () => {
        const { 'aria-label': name, ...options } = getWeekPickerCalendarProps(instance, false)
        const each = serverInstance(weekCalendarPrimitive as unknown as Primitive, options)
        made.push(each)
        return space.at(
          'calendar',
          { ...attrsOf(each, 'root'), 'aria-label': name },
          weekCalendarChildren(each, (slot) => space.names(`calendar:${slot}`), calendarSlotTags),
        )
      }
      const popupLabel = getWeekPickerPopupAttrs(instance, {})['aria-label']
      const positioner = space.at(
        'positioner',
        attrsOf(popover, 'positioner'),
        space.at(
          'popup',
          { ...attrsOf(popover, 'popup'), 'aria-label': popupLabel },
          calendarOf() +
            space.at(
              'close',
              { ...attrsOf(popover, 'close'), 'aria-label': getWeekPickerCloseLabel(model, {}) },
              'Done',
            ),
        ),
      )
      const html = `<${root} ${authoredOf(target, own).attributes}>${trigger}${
        inline ? calendarOf() : ''
      }${inPlace ? positioner : space.at('portal', attrsOf(popover, 'portal'), positioner)}</${root}>`
      for (const each of made) each.destroy()
      return html
    },
  }
}

const p = (primitive: unknown) => primitive as Primitive

/** The pickers lane of BN-706. */
const SCHEDULER_EVENTS = [
  { id: 'standup', title: 'Standup', start: '2026-11-10T09:00', end: '2026-11-10T09:30' },
  { id: 'review', title: 'Review', start: '2026-11-10T09:00', end: '2026-11-10T10:30' },
  { id: 'trip', title: 'Trip', start: '2026-11-09', end: '2026-11-12', allDay: true },
  {
    id: 'fixed',
    title: 'Fixed',
    start: '2026-11-11T08:30',
    end: '2026-11-11T09:00',
    readOnly: true,
  },
]

/** The neutral builder's Scheduler options for a state. */
const schedulerOptions = ({ selected, empty, labelled: _, ...props }: Props) => ({
  ...props,
  locale: (props.locale as string | undefined) ?? 'en-US',
  today: '2026-11-10',
  now: '2026-11-10T09:10',
  defaultDate: '2026-11-10',
  minTime: '08:00',
  maxTime: '11:00',
  events: empty ? [] : SCHEDULER_EVENTS,
  value: selected ? { start: '2026-11-10T09:00', end: '2026-11-10T10:00' } : undefined,
  onViewChange: props.view === undefined ? undefined : NOOP,
})

/**
 * Scheduler: the Root, the Heading, the navigation buttons and the Grid's or the Agenda's content
 * as the neutral builder's children function writes it; the template's content is the author's,
 * so the Grid and the Agenda keep it. Each Event and handle gets its `event` and `segment` as
 * properties, by the Event's id.
 */
function scheduler(): WebBuilder {
  const target = schedulerPrimitive as unknown as Primitive
  const root = `${ELEMENT_PREFIX}-scheduler`
  const space = namespace(
    Object.fromEntries(
      Object.entries(schedulerTags).map(([slot, tag]) => [
        slot,
        [
          slot === 'root'
            ? root
            : `${root}-${slot.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}`,
          tag,
        ] as const,
      ]),
    ),
  )
  const segments = (props: Props) => {
    const instance = serverInstance(target, schedulerOptions(props))
    const view = instance.view(undefined)
    const model = schedulerModelOf(view.state, view.options)
    const list =
      props.view === 'agenda'
        ? schedulerAgendaOf(view.state, view.options).days.flatMap((day) => day.events)
        : model.segments
    return { instance, view, model, list }
  }
  return {
    tags: space.tags,
    nameOf: space.names,
    authored: [...optionNames(target), 'date', 'start', 'time', 'weekday', 'edge', 'count'],
    properties(props) {
      const { view, model, list } = segments(props)
      const out: Record<string, Record<string, unknown>> = {
        [root]: authoredOf(target, schedulerOptions(props)).properties,
      }
      for (const segment of list) {
        const event = model.eventsById.get(segment.id)
        if (!event) continue
        const id = schedulerEventElementId(view.options, event, segment)
        out[`#${id}`] = { event, segment }
        out[`${space.names('moveHandle')}:has(> [aria-labelledby$=" ${id}"])`] = { event, segment }
        out[`${space.names('resizeHandle')}:has(> [aria-labelledby$=" ${id}"])`] = {
          event,
          segment,
        }
      }
      return out
    },
    markup(props) {
      const { instance, view, model } = segments(props)
      let handle = 0
      const own = authoredOf(target, schedulerOptions(props)).attributes
      const at = (slot: string, slotProps: Props = {}, inner = '', authored = '') =>
        space.at(slot, attrsOf(instance, slot, slotProps), inner, authored)
      const segment = (
        entry: { id: string; date: string; allDay: boolean },
        handles: boolean,
        inAgenda = false,
      ) => {
        const event = model.eventsById.get(entry.id)
        if (!event) return ''
        const common = { event, segment: entry }
        return [
          at('event', { ...common, inAgenda }, escape(event.title)),
          handles ? at('moveHandle', { ...common, id: `base-ui-handle-${(handle += 1)}` }) : '',
          handles && !entry.allDay
            ? at(
                'resizeHandle',
                { ...common, id: `base-ui-handle-${(handle += 1)}`, edge: 'end' },
                '',
                'edge="end"',
              )
            : '',
        ].join('')
      }
      let content: string
      if (props.view === 'agenda') {
        const agenda = schedulerAgendaOf(view.state, view.options)
        content = at(
          'agenda',
          {},
          agenda.days
            .map((day) =>
              at(
                'agendaDay',
                { date: day.date, headingId: `base-ui-heading-${day.date}` },
                at(
                  'agendaHeading',
                  { date: day.date, headingId: `base-ui-heading-${day.date}` },
                  `<time datetime="${day.date}">${escape(day.label)}</time>`,
                ) + day.events.map((entry) => segment(entry, false, true)).join(''),
                `date="${day.date}"`,
              ),
            )
            .join('') +
            (attrsOf(instance, 'empty').hidden === undefined ? at('empty', {}, 'No events') : ''),
        )
      } else {
        const grid = schedulerGridOf(view.state, view.options)
        const headerCell = (cellProps: { date?: string; weekday?: number }, authored: string) => {
          const cell = getSchedulerHeaderCellText(model, cellProps)
          const text = cell.datetime
            ? `<time datetime="${cell.datetime}">${escape(cell.short)}</time>`
            : escape(cell.short)
          return at('headerCell', cellProps, text, authored)
        }
        const rowHeader = (rowProps: { time?: string; section: string }, authored = '') =>
          at('rowHeader', rowProps, escape(schedulerRowHeaderText(model, rowProps) ?? ''), authored)
        const inner =
          grid.view === 'month'
            ? at(
                'gridHeader',
                {},
                at(
                  'gridRow',
                  {},
                  grid.weekdays
                    .map((weekday) =>
                      headerCell({ weekday: weekday.index }, `weekday="${weekday.index}"`),
                    )
                    .join(''),
                ),
              ) +
              at(
                'gridBody',
                {},
                grid.weeks
                  .map((week) =>
                    at(
                      'gridRow',
                      {},
                      week.days
                        .map((day) =>
                          at(
                            'slot',
                            { date: day.date },
                            day.events
                              .slice(0, 1)
                              .map((entry) => segment(entry, false))
                              .join('') +
                              (day.events.length > 1
                                ? at(
                                    'moreButton',
                                    { date: day.date, count: day.events.length - 1 },
                                    '',
                                    `date="${day.date}" count="${day.events.length - 1}"`,
                                  )
                                : ''),
                            `date="${day.date}"`,
                          ),
                        )
                        .join(''),
                    ),
                  )
                  .join(''),
              )
            : at(
                'gridHeader',
                {},
                at(
                  'gridRow',
                  {},
                  headerCell({}, '') +
                    grid.days
                      .map((day) => headerCell({ date: day.date }, `date="${day.date}"`))
                      .join(''),
                ) +
                  at(
                    'gridRow',
                    {},
                    rowHeader({ section: 'header' }) +
                      grid.allDay
                        .map((cell) =>
                          at(
                            'slot',
                            { date: cell.date },
                            cell.events.map((entry) => segment(entry, true)).join(''),
                            `date="${cell.date}"`,
                          ),
                        )
                        .join(''),
                  ),
              ) +
              at(
                'gridBody',
                {},
                grid.rows
                  .map((row, rowIndex) =>
                    at(
                      'gridRow',
                      {},
                      rowHeader(
                        { time: row.hourStart ? row.time : undefined, section: 'body' },
                        row.hourStart ? `time="${row.time}"` : '',
                      ) +
                        row.slots
                          .map((slot, dayIndex) =>
                            at(
                              'slot',
                              { start: slot.start },
                              slot.events.map((entry) => segment(entry, true)).join('') +
                                (grid.placeholder?.slot === slot.start ? at('placeholder') : '') +
                                (rowIndex === 0 && grid.now?.date === grid.days[dayIndex].date
                                  ? at('nowIndicator')
                                  : ''),
                              `start="${slot.start}"`,
                            ),
                          )
                          .join(''),
                    ),
                  )
                  .join(''),
              )
        content = at(
          'grid',
          props.labelled ? { 'aria-label': 'Calendar' } : {},
          inner,
          props.labelled ? 'aria-label="Calendar"' : '',
        )
      }
      const body =
        at('heading', { id: 'base-ui-heading' }, escape(schedulerHeadingText(model))) +
        at('prevButton') +
        at('todayButton', { text: 'Today' }, 'Today') +
        at('nextButton') +
        content +
        at('status')
      return `<${root} ${own} ${written(attrsOf(instance, 'root'))}>${body}</${root}>`
    },
  }
}

export const pickersBuilders = (): Record<string, WebBuilder> => ({
  'date-picker': picker(
    p(datePickerPrimitive),
    p(dateFieldPrimitive),
    p(calendarPrimitive),
    'Date',
    'day',
    false,
  ),
  'date-range-picker': picker(
    p(dateRangePickerPrimitive),
    p(dateFieldPrimitive),
    p(rangeCalendarPrimitive),
    'Stay',
    'day',
    true,
  ),
  'month-picker': picker(
    p(monthPickerPrimitive),
    p(monthFieldPrimitive),
    p(monthCalendarPrimitive),
    'Month',
    'month',
    false,
  ),
  'month-range-picker': picker(
    p(monthRangePickerPrimitive),
    p(monthFieldPrimitive),
    p(monthRangeCalendarPrimitive),
    'Months',
    'month',
    true,
  ),
  'year-picker': picker(
    p(yearPickerPrimitive),
    p(yearFieldPrimitive),
    p(yearCalendarPrimitive),
    'Year',
    'year',
    false,
  ),
  'year-range-picker': picker(
    p(yearRangePickerPrimitive),
    p(yearFieldPrimitive),
    p(yearRangeCalendarPrimitive),
    'Years',
    'year',
    true,
  ),
  'week-picker': weekPicker(),
  'time-picker': timePicker(timePickerPrimitive as unknown as Primitive, 'Time', false),
  'time-range-picker': timePicker(timeRangePickerPrimitive as unknown as Primitive, 'Times', true),
  scheduler: scheduler(),
})
