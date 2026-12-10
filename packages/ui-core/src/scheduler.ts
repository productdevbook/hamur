import { getCalendarFocusTarget } from './calendar'
import type { CalendarModel } from './calendar'
import {
  addDays,
  addMonths,
  compareDates,
  differenceInDays,
  endOfMonth,
  endOfWeek,
  formatDateRange,
  formatDayNumber,
  formatFullDate,
  formatMonthRange,
  getDayOfWeek,
  getMonthOf,
  getWeekInfo,
  getWeekdayName,
  parseDate,
  startOfMonth,
  startOfWeek,
} from './date'
import type { DateString, Weekday } from './date'
import type { DateTimeString, TimeString } from './dateField'
import { formatGridListLabel } from './grid-list'
import type { Props } from './props'

/**
 * Scheduler, a component upstream does not have (`docs/design/log/scheduler.md`, decision 63).
 * Pure: no `Date` in the API, no clock, no DOM. Values are floating wall-clock strings (row 3):
 * a timed value is a `DateTimeString`, an all-day value a `DateString`; times are minutes of the
 * day, `'24:00'` (1440) being the end of the day.
 */

// ---------------------------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------------------------

export type SchedulerView = 'day' | 'week' | 'workWeek' | 'month' | 'agenda'

/**
 * An event. `start` and `end` are both `DateTimeString` (timed) or both `DateString` (all-day);
 * `allDay: true` with date-times uses their dates. `end` is exclusive: a one-day all-day event on
 * November 10 has `end: '2026-11-11'`; an all-day event whose `end` equals its `start` shows on
 * that one day; a timed one whose `end` equals its `start` is zero-length (one slot tall).
 * `data` is the app's, passed back untouched. `id`s are unique.
 */
export interface SchedulerEvent<Data = unknown> {
  id: string
  title: string
  start: DateTimeString | DateString
  end: DateTimeString | DateString
  allDay?: boolean | undefined
  readOnly?: boolean | undefined
  disabled?: boolean | undefined
  data?: Data | undefined
}

/** A range of time (`DateTimeString`s) or of days (`DateString`s); `end` is exclusive. */
export interface SchedulerRange {
  start: DateTimeString | DateString
  end: DateTimeString | DateString
}

export type SchedulerEventChangeKind = 'move' | 'resize-start' | 'resize-end'

export interface SchedulerEventChange extends SchedulerRange {
  id: string
  kind: SchedulerEventChangeKind
  previous: SchedulerRange
}

/** The part of an event on one day (row 32). */
export interface SchedulerSegment {
  id: string
  date: DateString
  start: DateTimeString | DateString
  end: DateTimeString | DateString
  clippedStart: boolean
  clippedEnd: boolean
  allDay: boolean
}

/** `offset` and `span` in slots, fractions allowed (row 33). */
export interface SchedulerSegmentLayout extends SchedulerSegment {
  column: number
  columns: number
  offset: number
  span: number
}

export interface SchedulerDay {
  date: DateString
  today: boolean
  weekend: boolean
  outsideMonth: boolean
}

export interface SchedulerWeekday {
  index: number
  short: string
  long: string
}

export interface SchedulerPlaceholderData {
  slot: DateTimeString | DateString
  kind: 'move' | 'resize' | 'select'
  invalid: boolean
  offset: number
  span: number
}

export interface SchedulerGridData {
  view: Exclude<SchedulerView, 'agenda'>
  label: string
  days: SchedulerDay[]
  /** Month grid: the weekday of each column. */
  weekdays: SchedulerWeekday[]
  /** Time grid: one per slot row; `slots[n]` is the slot of `days[n]`. */
  rows: {
    time: TimeString
    hourStart: boolean
    slots: { start: DateTimeString; events: SchedulerSegmentLayout[] }[]
  }[]
  /** Time grid: the all-day cell of each day. */
  allDay: { date: DateString; events: SchedulerSegmentLayout[] }[]
  /** Month grid: weeks of days, each with its segments. */
  weeks: { days: (SchedulerDay & { events: SchedulerSegmentLayout[] })[] }[]
  /** The slot or cell that holds the pending preview, with its box. */
  placeholder: SchedulerPlaceholderData | null
  /** Today's column and the fraction of it, while now is inside the window. */
  now: { date: DateString; offset: number } | null
}

export interface SchedulerAgendaData {
  days: { date: DateString; label: string; today: boolean; events: SchedulerSegmentLayout[] }[]
}

export type SchedulerDateChangeReason =
  | 'previous-press'
  | 'next-press'
  | 'today-press'
  | 'keyboard'
  | 'imperative-action'
export type SchedulerViewChangeReason = 'imperative-action'
export type SchedulerValueChangeReason = 'pointer' | 'drag' | 'keyboard' | 'imperative-action'
export type SchedulerEventChangeReason = 'drag' | 'pointer' | 'keyboard' | 'imperative-action'
export type SchedulerEventActionReason = 'pointer' | 'keyboard'

export interface SchedulerActions {
  next(): void
  previous(): void
  today(): void
  goTo(date: DateString): void
  setView(view: SchedulerView): void
  moveEvent(id: string, start: SchedulerRange['start'], end: SchedulerRange['end']): void
  selectRange(range: SchedulerRange): void
  clearSelection(): void
  scrollToTime(time: TimeString): void
  focusEvent(id: string): void
}

/** Defaults in English; `{…}` placeholders (row 66); an empty string turns a message off. */
export interface SchedulerLabels {
  previousDay: string
  previousWeek: string
  previousWorkWeek: string
  previousMonth: string
  previousAgenda: string
  nextDay: string
  nextWeek: string
  nextWorkWeek: string
  nextMonth: string
  nextAgenda: string
  today: string
  allDay: string
  /** The name of an all-day cell: `{date}` is its weekday and date. */
  allDaySlot: string
  eventCount: string
  eventCountOne: string
  event: string
  eventAllDay: string
  eventMultiDay: string
  moveHandle: string
  resizeStartHandle: string
  resizeEndHandle: string
  moreEvents: string
  selected: string
  movePickedUp: string
  resizePickedUp: string
  step: string
  moved: string
  resizedStart: string
  resizedEnd: string
  moveCanceled: string
  resizeCanceled: string
  unavailable: string
}

export const DEFAULT_SCHEDULER_LABELS: SchedulerLabels = {
  previousDay: 'Previous day',
  previousWeek: 'Previous week',
  previousWorkWeek: 'Previous work week',
  previousMonth: 'Previous month',
  previousAgenda: 'Previous {count} days',
  nextDay: 'Next day',
  nextWeek: 'Next week',
  nextWorkWeek: 'Next work week',
  nextMonth: 'Next month',
  nextAgenda: 'Next {count} days',
  today: 'Today',
  allDay: 'All day',
  allDaySlot: '{date}, all day',
  eventCount: '{count} events',
  eventCountOne: '{count} event',
  event: '{title}, {start} to {end}, {date}',
  eventAllDay: '{title}, all day, {date}',
  eventMultiDay: '{title}, {start} to {end}',
  moveHandle: 'Move event',
  resizeStartHandle: 'Resize start of event',
  resizeEndHandle: 'Resize end of event',
  moreEvents: '{count} more events on {date}',
  selected: '{start} to {end}, {date}, selected',
  movePickedUp:
    '{title} picked up, {date} {start} to {end}. Arrow keys move, Enter drops, Escape cancels.',
  resizePickedUp:
    '{title} picked up to resize, {start} to {end}. Arrow keys resize, Enter drops, Escape cancels.',
  step: '{date} {start} to {end}',
  moved: '{title} moved from {oldStart} to {start}',
  resizedStart: '{title} now starts at {start}',
  resizedEnd: '{title} now ends at {end}',
  moveCanceled: 'Move canceled',
  resizeCanceled: 'Resize canceled',
  unavailable: 'That time is unavailable',
}

/** The labels over the defaults; an `undefined` entry is ignored (row 66). */
export function getSchedulerLabels(labels?: Partial<SchedulerLabels> | undefined): SchedulerLabels {
  if (!labels) {
    return DEFAULT_SCHEDULER_LABELS
  }
  const merged = { ...DEFAULT_SCHEDULER_LABELS }
  for (const key of Object.keys(labels) as (keyof SchedulerLabels)[]) {
    const value = labels[key]
    if (value !== undefined) {
      merged[key] = value
    }
  }
  return merged
}

export interface SchedulerRootState {
  view: SchedulerView
  range: { start: DateString; end: DateString } | null
  selecting: boolean
  moving: boolean
  resizing: boolean
  grabbed: boolean
  readOnly: boolean
  disabled: boolean
}

export interface SchedulerSlotState {
  today: boolean
  weekend: boolean
  unavailable: boolean
  outsideMonth: boolean
  selected: boolean
  preview: boolean
  highlighted: boolean
}

export interface SchedulerEventState {
  moving: boolean
  resizing: boolean
  grabbed: boolean
  hovered: boolean
  focused: boolean
  disabled: boolean
  readOnly: boolean
  allDay: boolean
  clippedStart: boolean
  clippedEnd: boolean
  past: boolean
  column: number
  columns: number
}

export type SchedulerHandleKind = 'move' | 'resize-start' | 'resize-end'

export interface SchedulerHandleState {
  grabbed: boolean
  hovered: boolean
  focused: boolean
  disabled: boolean
  edge: 'start' | 'end' | undefined
}

// ---------------------------------------------------------------------------------------------
// Minutes and wall-clock values
// ---------------------------------------------------------------------------------------------

const DAY_MINUTES = 1440
const EPOCH = '1970-01-01' as DateString
const TIME_PATTERN = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d{1,3})?)?$/

const pad2 = (value: number) => String(value).padStart(2, '0')

/** The minutes of a `TimeString`; `'24:00'` is 1440. `null` for anything else. */
export function parseSchedulerTime(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null
  }
  const match = TIME_PATTERN.exec(value)
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours === 24 && minutes === 0) {
    return DAY_MINUTES
  }
  if (hours > 23 || minutes > 59) {
    return null
  }
  return hours * 60 + minutes
}

/** `HH:MM` of minutes of the day; 1440 is `'24:00'`. */
export function formatSchedulerMinutes(minutes: number): TimeString {
  const clamped = Math.max(0, Math.min(DAY_MINUTES, Math.round(minutes)))
  return `${pad2(Math.floor(clamped / 60))}:${pad2(clamped % 60)}` as TimeString
}

/** Whether a value is a date (`YYYY-MM-DD`) rather than a date-time. */
export function isSchedulerDateOnly(value: string): value is DateString {
  return value.length === 10
}

/** Minutes since 1970-01-01 of a `DateString` (its midnight) or a `DateTimeString`. */
export function toSchedulerMinutes(value: string): number | null {
  const date = parseDate(value.slice(0, 10))
  if (!date) {
    return null
  }
  let minutes = 0
  if (value.length > 10) {
    const separator = value[10]
    if (separator !== 'T' && separator !== ' ') {
      return null
    }
    const time = parseSchedulerTime(value.slice(11))
    if (time === null) {
      return null
    }
    minutes = time
  }
  return differenceInDays(EPOCH, value.slice(0, 10) as DateString) * DAY_MINUTES + minutes
}

/** The `DateTimeString` of minutes since 1970-01-01. */
export function fromSchedulerMinutes(absolute: number): DateTimeString {
  const day = Math.floor(absolute / DAY_MINUTES)
  const minutes = absolute - day * DAY_MINUTES
  return `${addDays(EPOCH, day)}T${formatSchedulerMinutes(minutes)}` as DateTimeString
}

function dateOfMinutes(absolute: number): DateString {
  return addDays(EPOCH, Math.floor(absolute / DAY_MINUTES))
}

function dayStart(date: DateString) {
  return differenceInDays(EPOCH, date) * DAY_MINUTES
}

/** A date-time `n` minutes later (or earlier); days roll through `addDays`, never `Date`. */
export function addMinutes(dateTime: DateTimeString, minutes: number): DateTimeString {
  const absolute = toSchedulerMinutes(dateTime)
  return absolute === null ? dateTime : fromSchedulerMinutes(absolute + minutes)
}

/** `date` at `minutes` of the day (1440 is the next midnight). */
export function joinSchedulerDateTime(date: DateString, minutes: number): DateTimeString {
  return fromSchedulerMinutes(dayStart(date) + minutes)
}

/** Rounds minutes to the nearest multiple of `snap`. */
export function snapSchedulerMinutes(minutes: number, snap: number) {
  if (!(snap > 0)) {
    return Math.round(minutes)
  }
  const snapped = Math.round(minutes / snap) * snap
  return snapped === 0 ? 0 : snapped
}

// ---------------------------------------------------------------------------------------------
// Range and navigation (rows 27, 28)
// ---------------------------------------------------------------------------------------------

export interface SchedulerRangeOptions {
  firstDay: number
  weekend: readonly number[]
  agendaDays: number
  fixedWeeks: boolean
}

export interface SchedulerDateRange {
  /** The first day shown. */
  start: DateString
  /** The last day shown (inclusive). */
  end: DateString
  days: DateString[]
}

/** The days a view shows around its anchor `date`. */
export function getSchedulerRange(
  view: SchedulerView,
  date: DateString,
  options: SchedulerRangeOptions,
): SchedulerDateRange {
  let days: DateString[]
  switch (view) {
    case 'day':
      days = [date]
      break
    case 'week':
    case 'workWeek': {
      const first = startOfWeek(date, options.firstDay)
      days = Array.from({ length: 7 }, (_, index) => addDays(first, index))
      if (view === 'workWeek') {
        const workDays = days.filter((day) => !options.weekend.includes(getDayOfWeek(day)))
        days = workDays.length > 0 ? workDays : days
      }
      break
    }
    case 'month': {
      const first = startOfWeek(startOfMonth(date), options.firstDay)
      const last = endOfWeek(endOfMonth(date), options.firstDay)
      const weeks = options.fixedWeeks ? 6 : (differenceInDays(first, last) + 1) / 7
      days = Array.from({ length: weeks * 7 }, (_, index) => addDays(first, index))
      break
    }
    default: {
      const count = Math.max(1, Math.floor(options.agendaDays) || 1)
      days = Array.from({ length: count }, (_, index) => addDays(date, index))
    }
  }
  return { start: days[0], end: days[days.length - 1], days }
}

/** The anchor of the previous (`-1`) or next (`1`) range. */
export function getSchedulerNavigation(
  view: SchedulerView,
  date: DateString,
  direction: -1 | 1,
  agendaDays = 7,
): DateString {
  switch (view) {
    case 'day':
      return addDays(date, direction)
    case 'week':
    case 'workWeek':
      return addDays(date, 7 * direction)
    case 'month':
      return addMonths(date, direction)
    default:
      return addDays(date, Math.max(1, Math.floor(agendaDays) || 1) * direction)
  }
}

// ---------------------------------------------------------------------------------------------
// Slots (row 29)
// ---------------------------------------------------------------------------------------------

export interface SchedulerSlots {
  /** The window's start and end in minutes of the day. */
  min: number
  max: number
  /** Each row's start in minutes of the day. */
  starts: number[]
  rowCount: number
}

/** The rows of a day; a window that is not a multiple of `slotDuration` is rounded up. */
export function getSchedulerSlots(options: {
  minTime: string
  maxTime: string
  slotDuration: number
}): SchedulerSlots {
  const min = parseSchedulerTime(options.minTime) ?? 0
  let max = parseSchedulerTime(options.maxTime) ?? DAY_MINUTES
  if (max <= min) {
    max = DAY_MINUTES
  }
  const duration = options.slotDuration > 0 ? options.slotDuration : 30
  const rowCount = Math.max(1, Math.ceil((max - min) / duration))
  const starts = Array.from({ length: rowCount }, (_, index) => min + index * duration)
  return { min, max, starts, rowCount }
}

// ---------------------------------------------------------------------------------------------
// Segments and the overlap layout (rows 32, 33)
// ---------------------------------------------------------------------------------------------

interface EventSpan {
  allDay: boolean
  /** Timed: minutes since the epoch. */
  start: number
  end: number
  /** All-day: the first and the last day (inclusive). */
  firstDay: DateString
  lastDay: DateString
}

function getEventSpan(event: Pick<SchedulerEvent, 'start' | 'end' | 'allDay'>): EventSpan | null {
  const start = toSchedulerMinutes(event.start)
  const endRaw = toSchedulerMinutes(event.end)
  if (start === null) {
    return null
  }
  const allDay = event.allDay === true || isSchedulerDateOnly(event.start)
  const end = endRaw === null || endRaw < start ? start : endRaw
  if (allDay) {
    const firstDay = event.start.slice(0, 10) as DateString
    let lastDay: DateString
    if (endRaw === null || end <= start) {
      lastDay = firstDay
    } else if (isSchedulerDateOnly(event.end)) {
      lastDay = addDays(event.end.slice(0, 10) as DateString, -1)
    } else {
      // A date-time end after midnight touches its day.
      lastDay = dateOfMinutes(end - 1)
    }
    if (compareDates(lastDay, firstDay) < 0) {
      lastDay = firstDay
    }
    return { allDay, start, end, firstDay, lastDay }
  }
  return {
    allDay,
    start,
    end,
    firstDay: dateOfMinutes(start),
    lastDay: dateOfMinutes(end),
  }
}

/**
 * The segments of `events` on `days`: one per day an event touches, clipped to the window of
 * the day (`minTime` to `maxTime`) and flagged where it was. An event wholly outside a day's
 * window has no segment that day; a zero-length one has a segment where its instant is.
 */
export function getSchedulerSegments(
  events: readonly Pick<SchedulerEvent, 'id' | 'start' | 'end' | 'allDay'>[],
  days: readonly DateString[],
  options: { minTime: string; maxTime: string },
): SchedulerSegment[] {
  const min = parseSchedulerTime(options.minTime) ?? 0
  let max = parseSchedulerTime(options.maxTime) ?? DAY_MINUTES
  if (max <= min) {
    max = DAY_MINUTES
  }
  const segments: SchedulerSegment[] = []
  for (const date of days) {
    const start = dayStart(date)
    const windowStart = start + min
    const windowEnd = start + max
    for (const event of events) {
      const span = getEventSpan(event)
      if (!span) {
        continue
      }
      if (span.allDay) {
        if (compareDates(date, span.firstDay) >= 0 && compareDates(date, span.lastDay) <= 0) {
          segments.push({
            id: event.id,
            date,
            start: date,
            end: addDays(date, 1),
            clippedStart: date !== span.firstDay,
            clippedEnd: date !== span.lastDay,
            allDay: true,
          })
        }
        continue
      }
      if (span.end === span.start) {
        if (span.start >= windowStart && span.start < windowEnd) {
          const value = fromSchedulerMinutes(span.start)
          segments.push({
            id: event.id,
            date,
            start: value,
            end: value,
            clippedStart: false,
            clippedEnd: false,
            allDay: false,
          })
        }
        continue
      }
      const segmentStart = Math.max(span.start, windowStart)
      const segmentEnd = Math.min(span.end, windowEnd)
      if (segmentStart >= segmentEnd) {
        continue
      }
      segments.push({
        id: event.id,
        date,
        start: fromSchedulerMinutes(segmentStart),
        end: fromSchedulerMinutes(segmentEnd),
        clippedStart: span.start < segmentStart,
        clippedEnd: span.end > segmentEnd,
        allDay: false,
      })
    }
  }
  return segments
}

function segmentBounds(segment: SchedulerSegment, slotDuration: number) {
  const start = toSchedulerMinutes(segment.start) ?? 0
  const end = toSchedulerMinutes(segment.end) ?? start
  return { start, end, visualEnd: end > start ? end : start + slotDuration }
}

function compareSegments(a: SchedulerSegment, b: SchedulerSegment, slotDuration: number) {
  if (a.allDay !== b.allDay) {
    return a.allDay ? -1 : 1
  }
  const first = segmentBounds(a, slotDuration)
  const second = segmentBounds(b, slotDuration)
  if (first.start !== second.start) {
    return first.start - second.start
  }
  return second.visualEnd - first.visualEnd
}

/**
 * The overlap columns of one day's segments (row 33): sorted by start then longer first, a
 * cluster is a chain of transitively overlapping segments, each takes the first column whose
 * last end is at or before its start; touching segments share a column. All-day segments are
 * not laid out in columns. `offset` and `span` are in slots from the start of the slot the
 * segment starts in; a zero-length segment is one slot tall.
 */
export function layoutSchedulerSegments(
  segments: readonly SchedulerSegment[],
  options: { minTime: string; slotDuration: number },
): SchedulerSegmentLayout[] {
  const slotDuration = options.slotDuration > 0 ? options.slotDuration : 30
  const min = parseSchedulerTime(options.minTime) ?? 0
  const sorted = [...segments].sort((a, b) => {
    const byDate = compareDates(a.date, b.date)
    return byDate !== 0 ? byDate : compareSegments(a, b, slotDuration)
  })
  const result: SchedulerSegmentLayout[] = []
  let cluster: { layout: SchedulerSegmentLayout; end: number }[] = []
  let columnEnds: number[] = []
  let clusterEnd = -Infinity
  let clusterDate: DateString | null = null
  const closeCluster = () => {
    for (const entry of cluster) {
      entry.layout.columns = columnEnds.length
    }
    cluster = []
    columnEnds = []
    clusterEnd = -Infinity
  }
  for (const segment of sorted) {
    if (segment.allDay) {
      result.push({ ...segment, column: 0, columns: 1, offset: 0, span: 1 })
      continue
    }
    const bounds = segmentBounds(segment, slotDuration)
    if (segment.date !== clusterDate || bounds.start >= clusterEnd) {
      closeCluster()
      clusterDate = segment.date
    }
    let column = columnEnds.findIndex((end) => end <= bounds.start)
    if (column === -1) {
      column = columnEnds.length
      columnEnds.push(bounds.visualEnd)
    } else {
      columnEnds[column] = bounds.visualEnd
    }
    const relative = bounds.start - dayStart(segment.date)
    const slotStart = min + Math.floor((relative - min) / slotDuration) * slotDuration
    const layout: SchedulerSegmentLayout = {
      ...segment,
      column,
      columns: 1,
      offset: (relative - slotStart) / slotDuration,
      span: (bounds.visualEnd - bounds.start) / slotDuration,
    }
    cluster.push({ layout, end: bounds.visualEnd })
    clusterEnd = Math.max(clusterEnd, bounds.visualEnd)
    result.push(layout)
  }
  closeCluster()
  return result
}

// ---------------------------------------------------------------------------------------------
// Steps (row 30)
// ---------------------------------------------------------------------------------------------

/** An event moved by minutes and days; an all-day range moves by whole days only. */
export function moveSchedulerEvent(
  range: SchedulerRange,
  deltaMinutes: number,
  deltaDays: number,
): SchedulerRange {
  if (isSchedulerDateOnly(range.start)) {
    return {
      start: addDays(range.start as DateString, deltaDays),
      end: isSchedulerDateOnly(range.end)
        ? addDays(range.end as DateString, deltaDays)
        : addMinutes(range.end as DateTimeString, deltaDays * DAY_MINUTES),
    }
  }
  const delta = deltaMinutes + deltaDays * DAY_MINUTES
  return {
    start: addMinutes(range.start as DateTimeString, delta),
    end: addMinutes(range.end as DateTimeString, delta),
  }
}

/**
 * An edge moved by minutes; `null` when the event would be shorter than `minDuration` (the
 * start never passes the end).
 */
export function resizeSchedulerEvent(
  range: SchedulerRange,
  edge: 'start' | 'end',
  deltaMinutes: number,
  options: { minDuration: number },
): SchedulerRange | null {
  const start = toSchedulerMinutes(range.start)
  const end = toSchedulerMinutes(range.end)
  if (start === null || end === null) {
    return null
  }
  const nextStart = edge === 'start' ? start + deltaMinutes : start
  const nextEnd = edge === 'end' ? end + deltaMinutes : end
  if (nextEnd - nextStart < Math.max(1, options.minDuration)) {
    return null
  }
  return { start: fromSchedulerMinutes(nextStart), end: fromSchedulerMinutes(nextEnd) }
}

/** The range from an anchor slot to a head slot, in either order (row 50). */
export function extendSchedulerSelection(
  anchor: string,
  head: string,
  slotDuration: number,
): SchedulerRange {
  if (isSchedulerDateOnly(anchor)) {
    const [first, last] = compareDates(anchor, head) <= 0 ? [anchor, head] : [head, anchor]
    return { start: first as DateString, end: addDays(last as DateString, 1) }
  }
  const a = toSchedulerMinutes(anchor) ?? 0
  const b = toSchedulerMinutes(head) ?? a
  return {
    start: fromSchedulerMinutes(Math.min(a, b)),
    end: fromSchedulerMinutes(Math.max(a, b) + slotDuration),
  }
}

// ---------------------------------------------------------------------------------------------
// Texts (rows 34, 41, 45, 66, 67, 68)
// ---------------------------------------------------------------------------------------------

const formatters = new Map<string, Intl.DateTimeFormat>()

function getFormatter(locale: string, options: Intl.DateTimeFormatOptions) {
  const key = `${locale}|${JSON.stringify(options)}`
  let formatter = formatters.get(key)
  if (!formatter) {
    try {
      formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' })
    } catch {
      formatter = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' })
    }
    formatters.set(key, formatter)
  }
  return formatter
}

function utcOf(date: string, minutes = 0) {
  const parsed = parseDate(date.slice(0, 10))
  const value = new Date(0)
  if (parsed) {
    value.setUTCFullYear(parsed.year, parsed.month - 1, parsed.day)
  }
  value.setUTCHours(0, minutes, 0, 0)
  return value
}

const TIME_OPTIONS: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' }
const DAY_OPTIONS: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' }
const RANGE_OPTIONS: Intl.DateTimeFormatOptions = {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
}

/** A time of day in the locale's hour cycle: `9:30 AM`. */
export function formatSchedulerTime(locale: string, time: string | number): string {
  const minutes = typeof time === 'number' ? time : parseSchedulerTime(time)
  if (minutes === null) {
    return ''
  }
  return getFormatter(locale, TIME_OPTIONS).format(utcOf('2000-01-01', minutes % DAY_MINUTES))
}

/** `Tuesday, November 10`. */
export function formatSchedulerDay(locale: string, date: string): string {
  return parseDate(date.slice(0, 10)) ? getFormatter(locale, DAY_OPTIONS).format(utcOf(date)) : ''
}

function formatWeekday(locale: string, date: string) {
  return getFormatter(locale, { weekday: 'long' }).format(utcOf(date))
}

function timeOfValue(value: string) {
  const absolute = toSchedulerMinutes(value)
  return absolute === null ? 0 : absolute - dayStart(value.slice(0, 10) as DateString)
}

/** The Heading's text (row 41). */
export function getSchedulerHeading(
  view: SchedulerView,
  range: Pick<SchedulerDateRange, 'start' | 'end'> | null,
  locale: string,
): string {
  if (!range) {
    return ''
  }
  if (view === 'day') {
    return formatFullDate(locale, range.start)
  }
  if (view === 'month') {
    // The month of the range's middle day is the month the grid shows.
    const middle = addDays(range.start, Math.floor(differenceInDays(range.start, range.end) / 2))
    const month = getMonthOf(middle)
    return month ? formatMonthRange(locale, month, month) : ''
  }
  const formatter = getFormatter(locale, RANGE_OPTIONS)
  if (range.start === range.end) {
    return formatter.format(utcOf(range.start))
  }
  return formatDateRange(formatter, utcOf(range.start), utcOf(range.end))
}

function formatCount(labels: SchedulerLabels, locale: string, count: number) {
  let rule = 'other'
  try {
    rule = new Intl.PluralRules(locale).select(count)
  } catch {
    rule = count === 1 ? 'one' : 'other'
  }
  return formatGridListLabel(rule === 'one' ? labels.eventCountOne : labels.eventCount, {
    count: count.toLocaleString(locale),
  })
}

/** A Slot's name: weekday, date and time (or "all day"), then the count of events starting in it. */
export function getSchedulerSlotLabel(
  locale: string,
  slot: string,
  labels: SchedulerLabels,
  options: { count: number; kind: 'timed' | 'allDay' | 'month' },
): string {
  const day = formatSchedulerDay(locale, slot)
  let base: string
  if (options.kind === 'timed') {
    base = `${day}, ${formatSchedulerTime(locale, timeOfValue(slot))}`
  } else if (options.kind === 'allDay') {
    base = formatGridListLabel(labels.allDaySlot, { date: day })
  } else {
    base = day
  }
  if (options.count > 0) {
    const count = formatCount(labels, locale, options.count)
    if (count !== '') {
      return `${base}, ${count}`
    }
  }
  return base
}

/** An Event's name, its title first (row 34). */
export function getSchedulerEventLabel(
  event: Pick<SchedulerEvent, 'title' | 'start' | 'end' | 'allDay'>,
  locale: string,
  labels: SchedulerLabels,
): string {
  const span = getEventSpan(event)
  if (!span) {
    return event.title
  }
  if (span.allDay) {
    if (span.firstDay === span.lastDay) {
      return formatGridListLabel(labels.eventAllDay, {
        title: event.title,
        date: formatFullDate(locale, span.firstDay),
      })
    }
    return formatGridListLabel(labels.eventMultiDay, {
      title: event.title,
      start: formatFullDate(locale, span.firstDay),
      end: formatFullDate(locale, span.lastDay),
    })
  }
  const startDate = dateOfMinutes(span.start)
  const endDate = dateOfMinutes(span.end)
  const startTime = formatSchedulerTime(locale, span.start - dayStart(startDate))
  const endMinutes = span.end - dayStart(endDate)
  const sameDay = startDate === endDate || (endMinutes === 0 && addDays(startDate, 1) === endDate)
  if (sameDay) {
    return formatGridListLabel(labels.event, {
      title: event.title,
      start: startTime,
      end: formatSchedulerTime(locale, endMinutes === 0 && startDate !== endDate ? 0 : endMinutes),
      date: formatFullDate(locale, startDate),
    })
  }
  return formatGridListLabel(labels.eventMultiDay, {
    title: event.title,
    start: `${formatFullDate(locale, startDate)} ${startTime}`,
    end: `${formatFullDate(locale, endDate)} ${formatSchedulerTime(locale, endMinutes)}`,
  })
}

/** The name of the PrevButton or the NextButton in a view. */
export function getSchedulerNavigationLabel(
  view: SchedulerView,
  direction: -1 | 1,
  labels: SchedulerLabels,
  agendaDays: number,
): string {
  const previous = direction < 0
  switch (view) {
    case 'day':
      return previous ? labels.previousDay : labels.nextDay
    case 'week':
      return previous ? labels.previousWeek : labels.nextWeek
    case 'workWeek':
      return previous ? labels.previousWorkWeek : labels.nextWorkWeek
    case 'month':
      return previous ? labels.previousMonth : labels.nextMonth
    default:
      return formatGridListLabel(previous ? labels.previousAgenda : labels.nextAgenda, {
        count: agendaDays,
      })
  }
}

/** The MoreButton's name. */
export function getSchedulerMoreLabel(
  locale: string,
  labels: SchedulerLabels,
  date: string,
  count: number,
): string {
  return formatGridListLabel(labels.moreEvents, {
    count: count.toLocaleString(locale),
    date: formatSchedulerDay(locale, date),
  })
}

export type SchedulerAnnouncement =
  | { type: 'selected'; range: SchedulerRange }
  | { type: 'pickedUp'; kind: 'move' | 'resize'; title: string; range: SchedulerRange }
  | { type: 'step'; range: SchedulerRange }
  | { type: 'moved'; title: string; previous: SchedulerRange; range: SchedulerRange }
  | { type: 'resizedStart' | 'resizedEnd'; title: string; range: SchedulerRange }
  | { type: 'moveCanceled' | 'resizeCanceled' | 'unavailable' }

function rangeTexts(locale: string, range: SchedulerRange) {
  if (isSchedulerDateOnly(range.start)) {
    const last = isSchedulerDateOnly(range.end)
      ? addDays(range.end as DateString, -1)
      : (range.end.slice(0, 10) as DateString)
    const lastDay = compareDates(last, range.start) < 0 ? (range.start as DateString) : last
    return {
      start: formatSchedulerDay(locale, range.start),
      end: formatSchedulerDay(locale, lastDay),
      date: formatSchedulerDay(locale, range.start),
    }
  }
  const start = toSchedulerMinutes(range.start) ?? 0
  const end = toSchedulerMinutes(range.end) ?? start
  const startDate = dateOfMinutes(start)
  return {
    start: formatSchedulerTime(locale, start - dayStart(startDate)),
    end: formatSchedulerTime(locale, end - dayStart(dateOfMinutes(end))),
    date: formatSchedulerDay(locale, startDate),
  }
}

function withWeekday(locale: string, value: string) {
  if (isSchedulerDateOnly(value)) {
    return formatSchedulerDay(locale, value)
  }
  return `${formatWeekday(locale, value)} ${formatSchedulerTime(locale, timeOfValue(value))}`
}

/** The status region's text of an announcement; empty when its label is (row 67). */
export function getSchedulerAnnouncement(
  announcement: SchedulerAnnouncement,
  labels: SchedulerLabels,
  locale: string,
): string {
  switch (announcement.type) {
    case 'selected':
      return formatGridListLabel(labels.selected, rangeTexts(locale, announcement.range))
    case 'pickedUp':
      return formatGridListLabel(
        announcement.kind === 'move' ? labels.movePickedUp : labels.resizePickedUp,
        { title: announcement.title, ...rangeTexts(locale, announcement.range) },
      )
    case 'step':
      return formatGridListLabel(labels.step, rangeTexts(locale, announcement.range))
    case 'moved':
      return formatGridListLabel(labels.moved, {
        title: announcement.title,
        oldStart: withWeekday(locale, announcement.previous.start),
        oldEnd: withWeekday(locale, announcement.previous.end),
        start: withWeekday(locale, announcement.range.start),
        end: withWeekday(locale, announcement.range.end),
      })
    case 'resizedStart':
    case 'resizedEnd':
      return formatGridListLabel(
        announcement.type === 'resizedStart' ? labels.resizedStart : labels.resizedEnd,
        { title: announcement.title, ...rangeTexts(locale, announcement.range) },
      )
    case 'moveCanceled':
      return labels.moveCanceled
    case 'resizeCanceled':
      return labels.resizeCanceled
    default:
      return labels.unavailable
  }
}

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

export interface SchedulerModelInput {
  view: SchedulerView
  /** The anchor; `null` while it is not known (no `date`, no `defaultDate`, no `today`). */
  date: DateString | null
  events: readonly SchedulerEvent[]
  value: SchedulerRange | null
  slotDuration: number
  snapDuration: number
  largeStep: number
  defaultEventDuration: number
  minTime: string
  maxTime: string
  agendaDays: number
  fixedWeeks: boolean
  locale: string
  firstDayOfWeek?: number | null | undefined
  rtl: boolean
  today: DateString | null
  now: DateTimeString | null
  readOnly: boolean
  disabled: boolean
  isSlotUnavailable?: ((start: string, end: string) => boolean) | undefined
  labels: SchedulerLabels
}

export interface SchedulerModel {
  view: SchedulerView
  date: DateString | null
  locale: string
  rtl: boolean
  firstDay: Weekday
  weekend: Weekday[]
  range: SchedulerDateRange | null
  days: SchedulerDay[]
  dayIndex: Map<string, number>
  timeGrid: boolean
  slots: SchedulerSlots
  slotDuration: number
  snapDuration: number
  largeStep: number
  defaultEventDuration: number
  agendaDays: number
  fixedWeeks: boolean
  minTime: string
  maxTime: string
  today: DateString | null
  now: DateTimeString | null
  value: SchedulerRange | null
  readOnly: boolean
  disabled: boolean
  labels: SchedulerLabels
  events: readonly SchedulerEvent[]
  eventsById: Map<string, SchedulerEvent>
  /** The grid's segments (time grid: clipped to the window; month: whole days), laid out. */
  segments: SchedulerSegmentLayout[]
  /** The segments by the slot or cell they start in. */
  slotSegments: Map<string, SchedulerSegmentLayout[]>
  isSlotUnavailable: ((start: string, end: string) => boolean) | undefined
  unavailable: Map<string, boolean>
}

const FULL_DAY = { minTime: '00:00', maxTime: '24:00' }

/** The model the parts render from (rows 27 to 33, 47). */
export function resolveSchedulerModel(input: SchedulerModelInput): SchedulerModel {
  const info = getWeekInfo(input.locale)
  const firstDay = (
    input.firstDayOfWeek != null && input.firstDayOfWeek >= 0
      ? Math.floor(input.firstDayOfWeek) % 7
      : info.firstDay
  ) as Weekday
  const slotDuration = input.slotDuration > 0 ? input.slotDuration : 30
  const slots = getSchedulerSlots({
    minTime: input.minTime,
    maxTime: input.maxTime,
    slotDuration,
  })
  const range = input.date
    ? getSchedulerRange(input.view, input.date, {
        firstDay,
        weekend: info.weekend,
        agendaDays: input.agendaDays,
        fixedWeeks: input.fixedWeeks,
      })
    : null
  const month = input.view === 'month' && input.date ? getMonthOf(input.date) : null
  const days: SchedulerDay[] = (range?.days ?? []).map((date) => ({
    date,
    today: input.today === date,
    weekend: info.weekend.includes(getDayOfWeek(date)),
    outsideMonth: month !== null && getMonthOf(date) !== month,
  }))
  const dayIndex = new Map(days.map((day, index) => [day.date, index]))
  const timeGrid = input.view !== 'month' && input.view !== 'agenda'
  const eventsById = new Map<string, SchedulerEvent>()
  for (const event of input.events) {
    if (!eventsById.has(event.id)) {
      eventsById.set(event.id, event)
    }
  }
  const window = timeGrid
    ? { minTime: formatSchedulerMinutes(slots.min), maxTime: formatSchedulerMinutes(slots.max) }
    : FULL_DAY
  const segments =
    input.view === 'agenda'
      ? []
      : layoutSchedulerSegments(
          getSchedulerSegments(
            input.events,
            days.map((day) => day.date),
            window,
          ),
          { minTime: window.minTime, slotDuration },
        )
  const slotSegments = new Map<string, SchedulerSegmentLayout[]>()
  for (const segment of segments) {
    const slot = getSchedulerSegmentSlotId(segment, timeGrid, slots, slotDuration)
    const list = slotSegments.get(slot)
    if (list) {
      list.push(segment)
    } else {
      slotSegments.set(slot, [segment])
    }
  }
  return {
    view: input.view,
    date: input.date,
    locale: input.locale,
    rtl: input.rtl,
    firstDay,
    weekend: info.weekend,
    range,
    days,
    dayIndex,
    timeGrid,
    slots,
    slotDuration,
    snapDuration: input.snapDuration > 0 ? input.snapDuration : 15,
    largeStep: input.largeStep > 0 ? input.largeStep : 60,
    defaultEventDuration: input.defaultEventDuration > 0 ? input.defaultEventDuration : 60,
    agendaDays: input.agendaDays,
    fixedWeeks: input.fixedWeeks,
    minTime: formatSchedulerMinutes(slots.min),
    maxTime: formatSchedulerMinutes(slots.max),
    today: input.today,
    now: input.now,
    value: input.value,
    readOnly: input.readOnly,
    disabled: input.disabled,
    labels: input.labels,
    events: input.events,
    eventsById,
    segments,
    slotSegments,
    isSlotUnavailable: input.isSlotUnavailable,
    unavailable: new Map(),
  }
}

function getSchedulerSegmentSlotId(
  segment: SchedulerSegment,
  timeGrid: boolean,
  slots: SchedulerSlots,
  slotDuration: number,
): string {
  if (segment.allDay || !timeGrid) {
    return segment.date
  }
  const relative = timeOfValue(segment.start)
  // A segment that starts at the next midnight (the end of a 24:00 window) belongs to its date.
  const minutes = segment.start.slice(0, 10) === segment.date ? relative : relative + DAY_MINUTES
  const row = Math.max(0, Math.floor((minutes - slots.min) / slotDuration))
  return joinSchedulerDateTime(segment.date, slots.min + row * slotDuration)
}

/** The id of the Slot (`start` of a timed slot, or a date) that holds a segment. */
export function getSchedulerSegmentSlot(model: SchedulerModel, segment: SchedulerSegment): string {
  return getSchedulerSegmentSlotId(segment, model.timeGrid, model.slots, model.slotDuration)
}

/** The kind of a slot id in a model. */
export function getSchedulerSlotKind(
  model: SchedulerModel,
  slot: string,
): 'timed' | 'allDay' | 'month' {
  if (!isSchedulerDateOnly(slot)) {
    return 'timed'
  }
  return model.view === 'month' ? 'month' : 'allDay'
}

/** The exclusive end of a slot. */
export function getSchedulerSlotEnd(model: SchedulerModel, slot: string): string {
  return isSchedulerDateOnly(slot)
    ? addDays(slot, 1)
    : addMinutes(slot as DateTimeString, model.slotDuration)
}

/** Whether a slot exists in the model's grid. */
export function hasSchedulerSlot(model: SchedulerModel, slot: string): boolean {
  if (model.view === 'agenda' || !model.dayIndex.has(slot.slice(0, 10))) {
    return false
  }
  if (isSchedulerDateOnly(slot)) {
    return true
  }
  if (!model.timeGrid) {
    return false
  }
  const minutes = timeOfValue(slot)
  return (
    minutes >= model.slots.min &&
    (minutes - model.slots.min) % model.slotDuration === 0 &&
    minutes < model.slots.min + model.slots.rowCount * model.slotDuration
  )
}

/** Whether `isSlotUnavailable` refuses a slot (cached per model). */
export function isSchedulerSlotUnavailable(model: SchedulerModel, slot: string): boolean {
  if (!model.isSlotUnavailable) {
    return false
  }
  let cached = model.unavailable.get(slot)
  if (cached === undefined) {
    cached = model.isSlotUnavailable(slot, getSchedulerSlotEnd(model, slot)) === true
    model.unavailable.set(slot, cached)
  }
  return cached
}

/** The slots a range covers in the model's grid. */
export function getSchedulerRangeSlots(model: SchedulerModel, range: SchedulerRange): string[] {
  const result: string[] = []
  if (isSchedulerDateOnly(range.start)) {
    const last = isSchedulerDateOnly(range.end)
      ? addDays(range.end as DateString, -1)
      : (range.end.slice(0, 10) as DateString)
    for (const day of model.days) {
      if (compareDates(day.date, range.start) >= 0 && compareDates(day.date, last) <= 0) {
        result.push(day.date)
      }
    }
    return result
  }
  if (!model.timeGrid) {
    return result
  }
  const start = toSchedulerMinutes(range.start)
  const end = toSchedulerMinutes(range.end)
  if (start === null || end === null) {
    return result
  }
  const visualEnd = end > start ? end : start + 1
  for (const day of model.days) {
    const base = dayStart(day.date)
    for (const slotStart of model.slots.starts) {
      const from = base + slotStart
      const to = from + model.slotDuration
      if (from < visualEnd && to > start) {
        result.push(fromSchedulerMinutes(from))
      }
    }
  }
  return result
}

/** Whether a slot is covered by a range of the same kind (timed or days). */
export function isSchedulerSlotInRange(
  model: SchedulerModel,
  slot: string,
  range: SchedulerRange,
): boolean {
  if (isSchedulerDateOnly(slot) !== isSchedulerDateOnly(range.start)) {
    return false
  }
  if (isSchedulerDateOnly(slot)) {
    const end = isSchedulerDateOnly(range.end)
      ? range.end
      : addDays(range.end.slice(0, 10) as DateString, 1)
    return compareDates(slot, range.start) >= 0 && compareDates(slot, end) < 0
  }
  const from = toSchedulerMinutes(slot)
  const start = toSchedulerMinutes(range.start)
  const end = toSchedulerMinutes(range.end)
  if (from === null || start === null || end === null) {
    return false
  }
  return from < Math.max(end, start + 1) && from + model.slotDuration > start
}

/** Whether no slot of a range is unavailable. */
export function isSchedulerRangeAvailable(model: SchedulerModel, range: SchedulerRange): boolean {
  return getSchedulerRangeSlots(model, range).every(
    (slot) => !isSchedulerSlotUnavailable(model, slot),
  )
}

/**
 * Whether a range stays inside the visible days and, timed, inside their window: the start in
 * a visible day at or after `minTime` and before `maxTime`, the end at or before `maxTime` of a
 * visible day (an end at midnight closes the day before when the window ends at `24:00`).
 */
export function isSchedulerRangeInView(model: SchedulerModel, range: SchedulerRange): boolean {
  if (isSchedulerDateOnly(range.start)) {
    const last = isSchedulerDateOnly(range.end)
      ? addDays(range.end as DateString, -1)
      : (range.end.slice(0, 10) as DateString)
    const lastDay = compareDates(last, range.start) < 0 ? range.start : last
    return model.dayIndex.has(range.start) && model.dayIndex.has(lastDay)
  }
  const start = toSchedulerMinutes(range.start)
  const end = toSchedulerMinutes(range.end)
  if (start === null || end === null || end < start) {
    return false
  }
  const startDate = dateOfMinutes(start)
  const startTime = start - dayStart(startDate)
  if (
    !model.dayIndex.has(startDate) ||
    startTime < model.slots.min ||
    startTime >= model.slots.max
  ) {
    return false
  }
  let endDate = dateOfMinutes(end)
  let endTime = end - dayStart(endDate)
  if (endTime === 0 && end > start) {
    endDate = addDays(endDate, -1)
    endTime = DAY_MINUTES
  }
  return (
    model.dayIndex.has(endDate) &&
    endTime <= model.slots.max &&
    (endTime > model.slots.min || end === start)
  )
}

/** Whether two ranges are the same. */
export function isSameSchedulerRange(a: SchedulerRange | null, b: SchedulerRange | null) {
  if (!a || !b) {
    return a === b
  }
  return (
    (toSchedulerMinutes(a.start) ?? a.start) === (toSchedulerMinutes(b.start) ?? b.start) &&
    (toSchedulerMinutes(a.end) ?? a.end) === (toSchedulerMinutes(b.end) ?? b.end)
  )
}

/** Whether an event ended before now (`data-past`). */
export function isSchedulerEventPast(model: SchedulerModel, event: SchedulerEvent): boolean {
  if (!model.now) {
    return false
  }
  const span = getEventSpan(event)
  const now = toSchedulerMinutes(model.now)
  if (!span || now === null) {
    return false
  }
  if (span.allDay) {
    return dayStart(addDays(span.lastDay, 1)) <= now
  }
  return span.end <= now
}

/** The event's full range: an all-day event's days as `DateString`s. */
export function getSchedulerEventRange(event: SchedulerEvent): SchedulerRange {
  const span = getEventSpan(event)
  if (span?.allDay) {
    return { start: span.firstDay, end: addDays(span.lastDay, 1) }
  }
  return { start: event.start, end: event.end }
}

/** Whether an event is all day. */
export function isSchedulerEventAllDay(event: SchedulerEvent): boolean {
  return event.allDay === true || isSchedulerDateOnly(event.start)
}

// ---------------------------------------------------------------------------------------------
// The interaction state the dom controller keeps, as the parts read it
// ---------------------------------------------------------------------------------------------

export interface SchedulerPreview {
  kind: 'move' | 'resize' | 'select'
  range: SchedulerRange
  invalid: boolean
  /** Move and resize: the event. */
  eventId?: string | undefined
}

export interface SchedulerInteraction {
  /** The slot that last had focus, which holds the tab stop while it is in the grid. */
  activeSlot: string | null
  preview: SchedulerPreview | null
  grabbed: { eventId: string; handle: SchedulerHandleKind } | null
  hoveredEvent: string | null
  focusedEvent: string | null
  /** Events whose Event part has `disabled`. */
  disabledEvents: ReadonlySet<string>
}

export const EMPTY_SCHEDULER_INTERACTION: SchedulerInteraction = {
  activeSlot: null,
  preview: null,
  grabbed: null,
  hoveredEvent: null,
  focusedEvent: null,
  disabledEvents: new Set(),
}

/**
 * The slot that holds the roving tab stop (row 20): the last focused slot while it is in the
 * grid; else today's slot holding now, today's first visible slot, the first slot of the first
 * day (month: today's cell, else the first day).
 */
export function getSchedulerTabStop(
  model: SchedulerModel,
  activeSlot: string | null,
): string | null {
  if (model.view === 'agenda' || model.days.length === 0) {
    return null
  }
  if (
    activeSlot &&
    hasSchedulerSlot(model, activeSlot) &&
    !isSchedulerSlotUnavailable(model, activeSlot)
  ) {
    return activeSlot
  }
  const firstAvailable = (candidates: string[]) =>
    candidates.find((slot) => !isSchedulerSlotUnavailable(model, slot)) ?? candidates[0] ?? null
  const today = model.today && model.dayIndex.has(model.today) ? model.today : null
  if (!model.timeGrid) {
    return firstAvailable([...(today ? [today] : []), ...model.days.map((day) => day.date)])
  }
  const daySlots = (date: DateString) =>
    model.slots.starts.map((start) => joinSchedulerDateTime(date, start))
  if (today) {
    const slots = daySlots(today)
    const now = model.now && model.now.slice(0, 10) === today ? timeOfValue(model.now) : null
    if (now !== null && now >= model.slots.min && now < model.slots.max) {
      const row = Math.floor((now - model.slots.min) / model.slotDuration)
      const fromNow = firstAvailable(slots.slice(row))
      if (fromNow) {
        return fromNow
      }
    }
    return firstAvailable(slots)
  }
  return firstAvailable(daySlots(model.days[0].date))
}

// ---------------------------------------------------------------------------------------------
// The Grid's and the Agenda's model (row 47)
// ---------------------------------------------------------------------------------------------

function getPlaceholder(
  model: SchedulerModel,
  preview: SchedulerPreview | null,
): SchedulerPlaceholderData | null {
  if (!preview || model.days.length === 0) {
    return null
  }
  const allDay = isSchedulerDateOnly(preview.range.start)
  const window =
    model.timeGrid && !allDay ? { minTime: model.minTime, maxTime: model.maxTime } : FULL_DAY
  const segments = getSchedulerSegments(
    [{ id: '', start: preview.range.start, end: preview.range.end, allDay }],
    model.days.map((day) => day.date),
    window,
  )
  const [first] = layoutSchedulerSegments(segments, {
    minTime: window.minTime,
    slotDuration: model.slotDuration,
  })
  if (!first) {
    return null
  }
  return {
    slot: getSchedulerSegmentSlot(model, first) as DateTimeString | DateString,
    kind: preview.kind,
    invalid: preview.invalid,
    offset: first.offset,
    span: first.allDay ? 1 : first.span,
  }
}

/** The lists a Grid's children map (row 47). */
export function getSchedulerGridData(
  model: SchedulerModel,
  interaction: Pick<SchedulerInteraction, 'preview'> = EMPTY_SCHEDULER_INTERACTION,
): SchedulerGridData {
  const view = (model.view === 'agenda' ? 'week' : model.view) as SchedulerGridData['view']
  const label = getSchedulerHeading(model.view, model.range, model.locale)
  const segmentsOf = (slot: string) => model.slotSegments.get(slot) ?? []
  const weekdays: SchedulerWeekday[] =
    model.view === 'month'
      ? Array.from({ length: 7 }, (_, offset) => {
          const index = (model.firstDay + offset) % 7
          return {
            index,
            short: getWeekdayName(model.locale, index, 'short'),
            long: getWeekdayName(model.locale, index, 'long'),
          }
        })
      : []
  const rows: SchedulerGridData['rows'] = model.timeGrid
    ? model.slots.starts.map((start) => ({
        time: formatSchedulerMinutes(start),
        hourStart: start % 60 === 0,
        slots: model.days.map((day) => {
          const slot = joinSchedulerDateTime(day.date, start)
          return { start: slot, events: segmentsOf(slot) }
        }),
      }))
    : []
  const allDay: SchedulerGridData['allDay'] = model.timeGrid
    ? model.days.map((day) => ({ date: day.date, events: segmentsOf(day.date) }))
    : []
  const weeks: SchedulerGridData['weeks'] = []
  if (model.view === 'month') {
    for (let index = 0; index < model.days.length; index += 7) {
      weeks.push({
        days: model.days
          .slice(index, index + 7)
          .map((day) => ({ ...day, events: segmentsOf(day.date) })),
      })
    }
  }
  let now: SchedulerGridData['now'] = null
  if (model.timeGrid && model.today && model.now && model.dayIndex.has(model.today)) {
    const minutes = model.now.slice(0, 10) === model.today ? timeOfValue(model.now) : null
    if (minutes !== null && minutes >= model.slots.min && minutes < model.slots.max) {
      now = {
        date: model.today,
        offset: (minutes - model.slots.min) / (model.slots.max - model.slots.min),
      }
    }
  }
  return {
    view,
    label,
    days: model.days,
    weekdays,
    rows,
    allDay,
    weeks,
    placeholder: getPlaceholder(model, interaction.preview),
    now,
  }
}

/** The days an Agenda's children map, each with its events of the whole day (row 74). */
export function getSchedulerAgendaData(model: SchedulerModel): SchedulerAgendaData {
  const dates = model.days.map((day) => day.date)
  const segments = layoutSchedulerSegments(getSchedulerSegments(model.events, dates, FULL_DAY), {
    minTime: '00:00',
    slotDuration: model.slotDuration,
  })
  return {
    days: model.days.map((day) => ({
      date: day.date,
      label: formatFullDate(model.locale, day.date),
      today: day.today,
      events: segments.filter((segment) => segment.date === day.date),
    })),
  }
}

/** Whether the range has no events to show (Empty, row 75). */
export function isSchedulerEmpty(model: SchedulerModel): boolean {
  if (model.days.length === 0) {
    return true
  }
  if (model.view === 'agenda') {
    return getSchedulerAgendaData(model).days.every((day) => day.events.length === 0)
  }
  return model.segments.length === 0
}

// ---------------------------------------------------------------------------------------------
// Keys (rows 48 to 51)
// ---------------------------------------------------------------------------------------------

export interface SchedulerKeyModifiers {
  shiftKey?: boolean | undefined
  ctrlKey?: boolean | undefined
  metaKey?: boolean | undefined
  altKey?: boolean | undefined
}

export interface SchedulerKeyTarget {
  /** The slot focus moves to. */
  slot: string
  /** A new anchor when the target is in another range. */
  date?: DateString | undefined
}

function shiftSlotDays(slot: string, days: number) {
  if (isSchedulerDateOnly(slot)) {
    return addDays(slot, days)
  }
  return addMinutes(slot as DateTimeString, days * DAY_MINUTES)
}

/**
 * The slot a key moves focus to, or `null` when focus stays (rows 48, 49): the time grid's
 * arrows, Home and End (Ctrl: the grid's corners), Page Up and Page Down (the next range, the
 * same slot); the month grid's keys are Calendar's, plus Ctrl+Home and Ctrl+End. Edges stay;
 * unavailable slots are skipped.
 */
export function getSchedulerKeyTarget(
  model: SchedulerModel,
  from: string,
  key: string,
  modifiers: SchedulerKeyModifiers = {},
): SchedulerKeyTarget | null {
  if (model.view === 'agenda' || model.days.length === 0 || !model.date || modifiers.altKey) {
    return null
  }
  const ctrl = modifiers.ctrlKey === true || modifiers.metaKey === true
  const isEdgeKey = key === 'Home' || key === 'End'
  if (ctrl && !isEdgeKey) {
    return null
  }
  const available = (slot: string) => !isSchedulerSlotUnavailable(model, slot)

  if (key === 'PageUp' || key === 'PageDown') {
    const direction = key === 'PageUp' ? -1 : 1
    if (!model.timeGrid) {
      const target = getMonthKeyTarget(model, from, key, modifiers.shiftKey === true)
      return target ? { slot: target, date: target } : null
    }
    const date = getSchedulerNavigation(model.view, model.date, direction, model.agendaDays)
    const range = getSchedulerRange(model.view, date, {
      firstDay: model.firstDay,
      weekend: model.weekend,
      agendaDays: model.agendaDays,
      fixedWeeks: model.fixedWeeks,
    })
    const shift = differenceInDays(model.range!.start, range.start)
    let slot = shiftSlotDays(from, shift)
    if (!range.days.includes(slot.slice(0, 10) as DateString)) {
      slot = isSchedulerDateOnly(from)
        ? range.days[0]
        : joinSchedulerDateTime(range.days[0], timeOfValue(from))
    }
    return { slot, date }
  }

  if (!model.timeGrid) {
    if (ctrl) {
      const dates = model.days.map((day) => day.date)
      const ordered = key === 'Home' ? dates : [...dates].reverse()
      const target = ordered.find(available)
      return target && target !== from ? { slot: target } : null
    }
    const target = getMonthKeyTarget(model, from, key, modifiers.shiftKey === true)
    if (!target) {
      return null
    }
    return model.dayIndex.has(target) ? { slot: target } : { slot: target, date: target }
  }

  // The time grid: column `day`, row `row` (-1 is the all-day row).
  const dayCount = model.days.length
  const rowCount = model.slots.rowCount
  const day = model.dayIndex.get(from.slice(0, 10)) ?? 0
  const row = isSchedulerDateOnly(from)
    ? -1
    : Math.floor((timeOfValue(from) - model.slots.min) / model.slotDuration)
  const slotAt = (dayIndex: number, rowIndex: number) =>
    rowIndex < 0
      ? model.days[dayIndex].date
      : joinSchedulerDateTime(model.days[dayIndex].date, model.slots.starts[rowIndex])
  const search = (startDay: number, startRow: number, dDay: number, dRow: number) => {
    let d = startDay
    let r = startRow
    while (d >= 0 && d < dayCount && r >= -1 && r < rowCount) {
      const slot = slotAt(d, r)
      if (available(slot)) {
        return slot === from ? null : slot
      }
      d += dDay
      r += dRow
    }
    return null
  }
  const horizontal = model.rtl ? -1 : 1
  let target: string | null = null
  switch (key) {
    case 'ArrowLeft':
      target = search(day - horizontal, row, -horizontal, 0)
      break
    case 'ArrowRight':
      target = search(day + horizontal, row, horizontal, 0)
      break
    case 'ArrowUp':
      target = row < 0 ? null : search(day, row - 1, 0, -1)
      break
    case 'ArrowDown':
      target = search(day, row + 1, 0, 1)
      break
    case 'Home':
      if (ctrl) {
        target = searchGrid(model, available, 1, from)
      } else {
        target = search(0, row, 1, 0)
      }
      break
    case 'End':
      if (ctrl) {
        target = searchGrid(model, available, -1, from)
      } else {
        target = search(dayCount - 1, row, -1, 0)
      }
      break
    default:
      return null
  }
  return target ? { slot: target } : null
}

function searchGrid(
  model: SchedulerModel,
  available: (slot: string) => boolean,
  direction: 1 | -1,
  from: string,
) {
  const slots: string[] = []
  for (const day of model.days) {
    for (const start of model.slots.starts) {
      slots.push(joinSchedulerDateTime(day.date, start))
    }
  }
  // Row-major order: the first row of the first day is first.
  slots.sort((a, b) => {
    const rowA = timeOfValue(a)
    const rowB = timeOfValue(b)
    if (rowA !== rowB) {
      return rowA - rowB
    }
    return (model.dayIndex.get(a.slice(0, 10)) ?? 0) - (model.dayIndex.get(b.slice(0, 10)) ?? 0)
  })
  const ordered = direction > 0 ? slots : slots.reverse()
  const target = ordered.find(available) ?? null
  return target === from ? null : target
}

function getMonthKeyTarget(
  model: SchedulerModel,
  from: string,
  key: string,
  shiftKey: boolean,
): DateString | null {
  const calendar = {
    rtl: model.rtl,
    firstDay: model.firstDay,
    min: null,
    max: null,
    disabled: false,
    isDateDisabled: (date: DateString) => isSchedulerSlotUnavailable(model, date),
  } as unknown as CalendarModel
  return getCalendarFocusTarget(calendar, from as DateString, key, shiftKey)
}

/** The head of a pending range after Shift and an arrow, or `null` (row 50). */
export function getSchedulerExtendTarget(
  model: SchedulerModel,
  head: string,
  key: string,
): string | null {
  if (!model.dayIndex.has(head.slice(0, 10))) {
    return null
  }
  if (isSchedulerDateOnly(head)) {
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') {
      return null
    }
    const step = (key === 'ArrowRight' ? 1 : -1) * (model.rtl ? -1 : 1)
    const index = (model.dayIndex.get(head) ?? 0) + step
    return index >= 0 && index < model.days.length ? model.days[index].date : null
  }
  if (key !== 'ArrowUp' && key !== 'ArrowDown') {
    return null
  }
  const minutes = timeOfValue(head) + (key === 'ArrowDown' ? 1 : -1) * model.slotDuration
  if (
    minutes < model.slots.min ||
    minutes >= model.slots.min + model.slots.rowCount * model.slotDuration
  ) {
    return null
  }
  return joinSchedulerDateTime(head.slice(0, 10) as DateString, minutes)
}

export type SchedulerGrabKeyAction =
  | { type: 'drop' }
  | { type: 'cancel' }
  | { type: 'minutes'; delta: number }
  | { type: 'days'; delta: number }
  | { type: 'edge'; edge: 'start' | 'end' }
  | { type: 'none' }

/**
 * What a key does on a grabbed handle (row 51), or `null` when it is not handled: Enter and
 * Space drop, Escape cancels, Up and Down step by `snapDuration` (Shift: `largeStep`), Left and
 * Right move a day (physical; nothing for a resize or an all-day event's minutes), Home and End
 * go to the window's edges.
 */
export function getSchedulerGrabKeyAction(
  key: string,
  modifiers: SchedulerKeyModifiers,
  options: {
    handle: SchedulerHandleKind
    allDay: boolean
    snapDuration: number
    largeStep: number
  },
): SchedulerGrabKeyAction | null {
  if (modifiers.altKey || modifiers.ctrlKey || modifiers.metaKey) {
    return null
  }
  const step = modifiers.shiftKey ? options.largeStep : options.snapDuration
  switch (key) {
    case 'Enter':
    case ' ':
      return { type: 'drop' }
    case 'Escape':
      return { type: 'cancel' }
    case 'ArrowUp':
    case 'ArrowDown':
      return options.allDay
        ? { type: 'none' }
        : { type: 'minutes', delta: key === 'ArrowUp' ? -step : step }
    case 'ArrowLeft':
    case 'ArrowRight':
      return options.handle === 'move'
        ? { type: 'days', delta: key === 'ArrowLeft' ? -1 : 1 }
        : { type: 'none' }
    case 'Home':
    case 'End':
      return options.allDay
        ? { type: 'none' }
        : { type: 'edge', edge: key === 'Home' ? 'start' : 'end' }
    default:
      return null
  }
}

/** The range a grab key makes of the pending one, or `null` when the step is not taken. */
export function applySchedulerGrabKey(
  model: SchedulerModel,
  range: SchedulerRange,
  handle: SchedulerHandleKind,
  action: SchedulerGrabKeyAction,
): SchedulerRange | null {
  let next: SchedulerRange | null = null
  if (action.type === 'minutes') {
    next =
      handle === 'move'
        ? moveSchedulerEvent(range, action.delta, 0)
        : resizeSchedulerEvent(range, handle === 'resize-start' ? 'start' : 'end', action.delta, {
            minDuration: model.snapDuration,
          })
  } else if (action.type === 'days') {
    next = moveSchedulerEvent(range, 0, action.delta)
  } else if (action.type === 'edge') {
    const start = toSchedulerMinutes(range.start)
    const end = toSchedulerMinutes(range.end)
    if (start === null || end === null) {
      return null
    }
    const date = dateOfMinutes(start)
    const windowStart = dayStart(date) + model.slots.min
    const windowEnd = dayStart(date) + model.slots.max
    if (handle === 'move') {
      const duration = end - start
      next =
        action.edge === 'start'
          ? {
              start: fromSchedulerMinutes(windowStart),
              end: fromSchedulerMinutes(windowStart + duration),
            }
          : {
              start: fromSchedulerMinutes(windowEnd - duration),
              end: fromSchedulerMinutes(windowEnd),
            }
    } else if (handle === 'resize-start') {
      next =
        action.edge === 'start'
          ? { start: fromSchedulerMinutes(windowStart), end: range.end }
          : null
    } else {
      next =
        action.edge === 'end' ? { start: range.start, end: fromSchedulerMinutes(windowEnd) } : null
    }
    if (
      next &&
      (toSchedulerMinutes(next.end) ?? 0) - (toSchedulerMinutes(next.start) ?? 0) <
        model.snapDuration
    ) {
      next = null
    }
  }
  if (!next || !isSchedulerRangeInView(model, next)) {
    return null
  }
  return next
}

/**
 * The range a pointer delta makes of an event (rows 30, 53): `dx` and `dy` in columns and rows
 * (fractions), snapped to `snapDuration`; `null` when it would leave the view.
 */
export function applySchedulerPointerDelta(
  model: SchedulerModel,
  range: SchedulerRange,
  handle: SchedulerHandleKind,
  columns: number,
  rows: number,
): SchedulerRange | null {
  const allDay = isSchedulerDateOnly(range.start)
  let next: SchedulerRange | null
  if (handle === 'move') {
    if (allDay || !model.timeGrid) {
      const days = Math.round(columns) + (model.timeGrid ? 0 : 7 * Math.round(rows))
      next = moveSchedulerEvent(range, 0, days)
    } else {
      next = moveSchedulerEvent(
        range,
        snapSchedulerMinutes(rows * model.slotDuration, model.snapDuration),
        Math.round(columns),
      )
    }
  } else {
    if (allDay || !model.timeGrid) {
      return null
    }
    next = resizeSchedulerEvent(
      range,
      handle === 'resize-start' ? 'start' : 'end',
      snapSchedulerMinutes(rows * model.slotDuration, model.snapDuration),
      { minDuration: model.snapDuration },
    )
  }
  return next && isSchedulerRangeInView(model, next) ? next : null
}

/** The range a click-to-place drop on `slot` makes of an event (row 54), or `null`. */
export function placeSchedulerEvent(
  model: SchedulerModel,
  range: SchedulerRange,
  handle: SchedulerHandleKind,
  slot: string,
): SchedulerRange | null {
  const allDay = isSchedulerDateOnly(range.start)
  if (allDay !== isSchedulerDateOnly(slot) || !hasSchedulerSlot(model, slot)) {
    return null
  }
  let next: SchedulerRange | null
  if (allDay) {
    next =
      handle === 'move'
        ? moveSchedulerEvent(
            range,
            0,
            differenceInDays(range.start as DateString, slot as DateString),
          )
        : null
  } else {
    const start = toSchedulerMinutes(range.start) ?? 0
    const end = toSchedulerMinutes(range.end) ?? start
    const slotStart = toSchedulerMinutes(slot) ?? 0
    if (handle === 'move') {
      next = {
        start: fromSchedulerMinutes(slotStart),
        end: fromSchedulerMinutes(slotStart + end - start),
      }
    } else if (handle === 'resize-start') {
      next =
        end - slotStart >= model.snapDuration
          ? { start: fromSchedulerMinutes(slotStart), end: range.end }
          : null
    } else {
      const slotEnd = slotStart + model.slotDuration
      next =
        slotEnd - start >= model.snapDuration
          ? { start: range.start, end: fromSchedulerMinutes(slotEnd) }
          : null
    }
  }
  return next && isSchedulerRangeInView(model, next) ? next : null
}

/** The range Enter or a click selects from a slot: `defaultEventDuration`, or the day (row 50). */
export function getSchedulerDefaultSelection(model: SchedulerModel, slot: string): SchedulerRange {
  if (isSchedulerDateOnly(slot)) {
    return { start: slot, end: addDays(slot, 1) }
  }
  const start = toSchedulerMinutes(slot) ?? 0
  const date = dateOfMinutes(start)
  const windowEnd = dayStart(date) + model.slots.max
  const end = Math.min(start + model.defaultEventDuration, windowEnd)
  return {
    start: slot as DateTimeString,
    end: fromSchedulerMinutes(Math.max(end, start + model.slotDuration)),
  }
}

/** The slot of a pending selection's head `rows` rows and `columns` columns from its anchor. */
export function offsetSchedulerSlot(
  model: SchedulerModel,
  anchor: string,
  columns: number,
  rows: number,
): string {
  if (isSchedulerDateOnly(anchor)) {
    const index = model.dayIndex.get(anchor) ?? 0
    const step = model.timeGrid ? columns : columns + 7 * rows
    const target = Math.max(0, Math.min(model.days.length - 1, index + step))
    return model.days[target].date
  }
  const minutes = timeOfValue(anchor)
  const row = Math.floor((minutes - model.slots.min) / model.slotDuration)
  const target = Math.max(0, Math.min(model.slots.rowCount - 1, row + rows))
  return joinSchedulerDateTime(anchor.slice(0, 10) as DateString, model.slots.starts[target])
}

// ---------------------------------------------------------------------------------------------
// State and part props (rows 34 to 46, 72, 73)
// ---------------------------------------------------------------------------------------------

export function getSchedulerRootState(
  model: SchedulerModel,
  interaction: SchedulerInteraction,
): SchedulerRootState {
  const preview = interaction.preview
  return {
    view: model.view,
    range: model.range ? { start: model.range.start, end: model.range.end } : null,
    selecting: preview?.kind === 'select',
    moving: preview?.kind === 'move',
    resizing: preview?.kind === 'resize',
    grabbed: interaction.grabbed !== null,
    readOnly: model.readOnly,
    disabled: model.disabled,
  }
}

export function getSchedulerRootProps(model: SchedulerModel, headingId: string | null): Props {
  return {
    role: 'group',
    'aria-labelledby': headingId ?? undefined,
    'aria-disabled': model.disabled ? 'true' : undefined,
    style: {
      '--scheduler-slot-count': String(model.timeGrid ? model.slots.rowCount : 0),
      '--scheduler-day-count': String(
        model.timeGrid ? model.days.length : Math.min(7, model.days.length),
      ),
      '--scheduler-slot-duration': String(model.slotDuration),
    },
  }
}

export function getSchedulerSlotState(
  model: SchedulerModel,
  interaction: SchedulerInteraction,
  slot: string,
  tabStop: string | null,
): SchedulerSlotState {
  const day = model.days[model.dayIndex.get(slot.slice(0, 10)) ?? -1]
  const inRange = (range: SchedulerRange | null) =>
    range !== null && isSchedulerSlotInRange(model, slot, range)
  const preview = interaction.preview
  return {
    today: day?.today ?? false,
    weekend: day?.weekend ?? false,
    unavailable: isSchedulerSlotUnavailable(model, slot),
    outsideMonth: day?.outsideMonth ?? false,
    selected:
      model.value !== null &&
      isSchedulerDateOnly(model.value.start) === isSchedulerDateOnly(slot) &&
      inRange(model.value),
    preview:
      preview?.kind === 'select' &&
      isSchedulerDateOnly(preview.range.start) === isSchedulerDateOnly(slot) &&
      inRange(preview.range),
    highlighted: tabStop === slot,
  }
}

export function getSchedulerSlotProps(
  model: SchedulerModel,
  slot: string,
  state: SchedulerSlotState,
): Props {
  const kind = getSchedulerSlotKind(model, slot)
  const count = model.slotSegments.get(slot)?.length ?? 0
  return {
    role: 'gridcell',
    tabIndex: state.highlighted ? 0 : -1,
    'aria-label': getSchedulerSlotLabel(model.locale, slot, model.labels, { count, kind }),
    'aria-selected': state.unavailable ? undefined : state.selected ? 'true' : 'false',
    'aria-disabled': state.unavailable ? 'true' : undefined,
    'aria-current': kind !== 'timed' && state.today ? 'date' : undefined,
  }
}

export function getSchedulerEventState(
  model: SchedulerModel,
  interaction: SchedulerInteraction,
  event: SchedulerEvent,
  segment: SchedulerSegment | undefined,
  disabledProp: boolean,
): SchedulerEventState {
  const preview = interaction.preview
  const layout = segment as Partial<SchedulerSegmentLayout> | undefined
  return {
    moving: preview?.kind === 'move' && preview.eventId === event.id,
    resizing: preview?.kind === 'resize' && preview.eventId === event.id,
    grabbed: interaction.grabbed?.eventId === event.id,
    hovered: interaction.hoveredEvent === event.id,
    focused: interaction.focusedEvent === event.id,
    disabled: disabledProp || event.disabled === true,
    readOnly: event.readOnly === true,
    allDay: segment?.allDay ?? isSchedulerEventAllDay(event),
    clippedStart: segment?.clippedStart ?? false,
    clippedEnd: segment?.clippedEnd ?? false,
    past: isSchedulerEventPast(model, event),
    column: layout?.column ?? 0,
    columns: layout?.columns ?? 1,
  }
}

/** The CSS variables of a segment's box (row 33) for an Event, its handles and the Placeholder. */
export function getSchedulerSegmentStyle(
  box:
    | SchedulerSegment
    | Partial<Pick<SchedulerSegmentLayout, 'column' | 'columns' | 'offset' | 'span'>>
    | undefined,
): Record<string, string> {
  const layout = box as Partial<SchedulerSegmentLayout> | undefined
  return {
    '--scheduler-event-offset': String(round(layout?.offset ?? 0)),
    '--scheduler-event-span': String(round(layout?.span ?? 1)),
    '--scheduler-event-column': String(layout?.column ?? 0),
    '--scheduler-event-columns': String(layout?.columns ?? 1),
  }
}

function round(value: number) {
  return Math.round(value * 10000) / 10000
}

/** Whether an event can be moved or resized now (rows 37, 59). */
export function canMoveSchedulerEvent(
  model: SchedulerModel,
  event: SchedulerEvent,
  disabledEvents: ReadonlySet<string>,
): boolean {
  return !(
    model.readOnly ||
    model.disabled ||
    event.readOnly === true ||
    event.disabled === true ||
    disabledEvents.has(event.id)
  )
}

export function getSchedulerHandleState(
  model: SchedulerModel,
  interaction: SchedulerInteraction,
  event: SchedulerEvent,
  handle: SchedulerHandleKind,
): SchedulerHandleState {
  return {
    grabbed: interaction.grabbed?.eventId === event.id && interaction.grabbed.handle === handle,
    hovered: interaction.hoveredEvent === event.id,
    focused: interaction.focusedEvent === event.id,
    disabled: !canMoveSchedulerEvent(model, event, interaction.disabledEvents),
    edge: handle === 'move' ? undefined : handle === 'resize-start' ? 'start' : 'end',
  }
}

/** The id of an Event's element, which its handles name themselves after (row 37). */
export function getSchedulerEventElementId(prefix: string, eventId: string, date: string) {
  return `${prefix}-event-${eventId.replace(/[^\w-]/g, '_')}-${date}`
}

export interface SchedulerHeaderCellText {
  label: string | undefined
  abbr: string | undefined
  short: string
  datetime: string | undefined
}

/** The texts of a HeaderCell (row 43): by date in the time grid, by weekday in the month grid. */
export function getSchedulerHeaderCellText(
  model: SchedulerModel,
  options: { date?: string | undefined; weekday?: number | undefined },
): SchedulerHeaderCellText {
  if (options.date && parseDate(options.date)) {
    const date = options.date as DateString
    const day = formatSchedulerDay(model.locale, date)
    const short = `${getWeekdayName(model.locale, getDayOfWeek(date), 'short')} ${formatDayNumber(model.locale, parseDate(date)!.day)}`
    return { label: day, abbr: day, short, datetime: date }
  }
  if (options.weekday != null) {
    return {
      label: undefined,
      abbr: getWeekdayName(model.locale, options.weekday, 'long'),
      short: getWeekdayName(model.locale, options.weekday, 'short'),
      datetime: undefined,
    }
  }
  return { label: undefined, abbr: undefined, short: '', datetime: undefined }
}
