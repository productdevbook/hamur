import {
  compareDates,
  formatFullDate,
  getWeekInfo,
  getWeekdayName,
  isLocaleRtl,
  isValidDate,
} from './date'
import type { DateString, Weekday } from './date'
import {
  HEAT_LEVELS,
  formatHeatNumber,
  getHeatLegend,
  getHeatLevel,
  getHeatLevelCount,
} from './heat-level'
import type { GetHeatLevel, HeatLegendLevel } from './heat-level'
import { formatPaginationLabel } from './pagination'
import {
  DAY_MINUTES,
  formatTimeOfDay,
  getWallClockFormatter,
  parseTimeOfDay,
  toTimeOfDay,
  toWallClock,
} from './time-of-day'

/**
 * The pure decisions of Availability Grid: the value as merged ranges of minutes per day, the days
 * and slots of the grid, what a painted rectangle does to the value, the state, name and level of
 * each slot, the keys and the texts. Days are weekdays or dates and times are wall-clock strings:
 * no `Date`, clock or time zone is read.
 */

/** A column: a weekday, 0 (Sunday) to 6, or a date `YYYY-MM-DD`. */
export type AvailabilityDay = Weekday | DateString

/** A free time on one day, `HH:mm`; `end` is exclusive and may be `'24:00'`. */
export interface AvailabilityRange {
  day: AvailabilityDay
  start: string
  end: string
}

/** What one person answered, for the heat view. */
export interface AvailabilityResponse {
  id: string
  /** The person's name, shown and read as who is free. */
  label?: string | undefined
  value: readonly AvailabilityRange[]
}

/** `auto`: the first slot decides. */
export type AvailabilityPaintMode = 'auto' | 'add' | 'remove'
export type AvailabilityTouchMode = 'hold' | 'drag'
export type AvailabilityPaint = 'add' | 'remove'
export type AvailabilityGetLevel = GetHeatLevel
export type AvailabilityIsSlotUnavailable = (day: AvailabilityDay, time: string) => boolean

/** The texts, with `{placeholders}`; an empty one says nothing. */
export interface AvailabilityGridLabels {
  /** The grid's name without a Caption. */
  grid: string
  /** A slot's name. `{day}`, `{start}` and `{end}` are in the locale's format. */
  cell: string
  /** Added to an unavailable slot's text in ActiveCell; its name leaves it to `aria-disabled`. */
  unavailable: string
  /** Added to a slot's name with `responses`. `{count}` of `{total}` people are free. */
  count: string
  /** Several days in a status text. */
  days: string
  /** Status text after several slots were added. `{days}`, `{start}` and `{end}`. */
  added: string
  /** Status text after several slots were removed. */
  removed: string
  /** Status text when a drag or a keyboard rectangle is undone. */
  canceled: string
  /** A legend level's text. `{min}` and `{max}` are the counts it covers. */
  level: string
  /** The text of the legend's level 0. */
  levelEmpty: string
}

export const DEFAULT_AVAILABILITY_GRID_LABELS: AvailabilityGridLabels = {
  grid: 'Availability',
  cell: '{day}, {start} to {end}',
  unavailable: 'unavailable',
  count: '{count} of {total} available',
  days: '{start} to {end}',
  added: 'Added {days}, {start} to {end}',
  removed: 'Removed {days}, {start} to {end}',
  canceled: 'Canceled',
  level: '{min} to {max}',
  levelEmpty: 'None',
}

/** The labels over the defaults; an `undefined` one keeps the default. */
export function getAvailabilityGridLabels(
  labels: Partial<AvailabilityGridLabels> | undefined,
): AvailabilityGridLabels {
  if (!labels) return DEFAULT_AVAILABILITY_GRID_LABELS
  const out = { ...DEFAULT_AVAILABILITY_GRID_LABELS }
  for (const key of Object.keys(labels) as (keyof AvailabilityGridLabels)[]) {
    const value = labels[key]
    if (value !== undefined) out[key] = value
  }
  return out
}

export const AVAILABILITY_GRID_DEFAULTS = {
  locale: 'en-US',
  minTime: '00:00',
  maxTime: '24:00',
  slotDuration: 30,
  paintMode: 'auto' as AvailabilityPaintMode,
  touchMode: 'hold' as AvailabilityTouchMode,
  longPressDelay: 250,
  levels: HEAT_LEVELS,
}

export const AVAILABILITY_GRID_WARNINGS = {
  value:
    'AvailabilityGrid ignores the ranges {ranges}: a range needs a `day` (0 to 6, or a date ' +
    '`YYYY-MM-DD`) and an `HH:mm` `start` before its `end`. Split a range across midnight in two, ' +
    "the first ending at `'24:00'`.",
  days:
    'AvailabilityGrid ignores the `days` {days}: a day is a weekday from 0 (Sunday) to 6 or a date ' +
    '`YYYY-MM-DD`, once. Pass each column one valid day.',
  window:
    'AvailabilityGrid got `minTime` "{min}" and `maxTime` "{max}", so it shows the whole day. Pass ' +
    '`HH:mm` times with `minTime` before `maxTime`.',
  slot:
    'AvailabilityGrid cannot divide {min} to {max} into slots of {duration} minutes, so its last slot ' +
    'is shorter. Pass a `slotDuration` that divides the time shown.',
  levels: 'AvailabilityGrid needs at least 2 `levels`, so it uses 2. Pass an integer of 2 or more.',
  getLevel:
    'AvailabilityGrid `getLevel` returned a level outside 0 to {top} for the counts {counts}, so it ' +
    'was clamped. Return an integer from 0 to `levels - 1`.',
}

// ---------------------------------------------------------------------------------------------
// Ranges
// ---------------------------------------------------------------------------------------------

interface Interval {
  start: number
  end: number
}
type Days = Map<AvailabilityDay, Interval[]>

export const isAvailabilityDay = (day: unknown): day is AvailabilityDay =>
  typeof day === 'number' ? Number.isInteger(day) && day >= 0 && day <= 6 : isValidDate(day)

/** Weekdays from Sunday, then dates in order. */
function compareDays(a: AvailabilityDay, b: AvailabilityDay) {
  if (typeof a === 'number') return typeof b === 'number' ? a - b : -1
  return typeof b === 'number' ? 1 : compareDates(a, b)
}

function toInterval(range: AvailabilityRange | null | undefined): Interval | null {
  const start = parseTimeOfDay(range?.start)
  const end = parseTimeOfDay(range?.end)
  return start !== null && end !== null && start < end && isAvailabilityDay(range!.day)
    ? { start, end }
    : null
}

/** The intervals sorted, the touching and overlapping ones as one. */
function merge(intervals: readonly Interval[]): Interval[] {
  const out: Interval[] = []
  for (const { start, end } of intervals.slice().sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1]
    if (last && start <= last.end) last.end = Math.max(last.end, end)
    else out.push({ start, end })
  }
  return out
}

function toDays(value: readonly AvailabilityRange[] | null | undefined): Days {
  const days: Days = new Map()
  if (!Array.isArray(value)) return days
  for (const range of value as readonly AvailabilityRange[]) {
    const interval = toInterval(range)
    if (!interval) continue
    const list = days.get(range.day)
    if (list) list.push(interval)
    else days.set(range.day, [interval])
  }
  for (const [day, list] of days) days.set(day, merge(list))
  return days
}

function toRanges(days: Days): AvailabilityRange[] {
  return Array.from(days.keys())
    .sort(compareDays)
    .flatMap((day) =>
      days.get(day)!.map(({ start, end }) => ({
        day,
        start: toTimeOfDay(start),
        end: toTimeOfDay(end),
      })),
    )
}

/**
 * The ranges sorted by day and start, with the touching and overlapping ones of a day as one.
 * Weekdays come before dates; a range that is not valid is left out.
 */
export const normalizeAvailabilityRanges = (
  value: readonly AvailabilityRange[] | null | undefined,
): AvailabilityRange[] => toRanges(toDays(value))

/** `value` with `ranges` added, normalized. */
export const addAvailabilityRanges = (
  value: readonly AvailabilityRange[],
  ranges: readonly AvailabilityRange[],
): AvailabilityRange[] => normalizeAvailabilityRanges([...value, ...ranges])

/** `value` without the minutes of `ranges`, normalized: a range may be cut in two. */
export function removeAvailabilityRanges(
  value: readonly AvailabilityRange[],
  ranges: readonly AvailabilityRange[],
): AvailabilityRange[] {
  const days = toDays(value)
  for (const [day, holes] of toDays(ranges)) {
    let left = days.get(day)
    if (!left) continue
    for (const hole of holes) {
      left = left.flatMap(({ start, end }) =>
        hole.end <= start || hole.start >= end
          ? [{ start, end }]
          : [
              { start, end: hole.start },
              { start: hole.end, end },
            ].filter((part) => part.start < part.end),
      )
    }
    days.set(day, left)
  }
  return toRanges(days)
}

/** Whether two values cover the same minutes. */
export function isSameAvailability(
  a: readonly AvailabilityRange[] | null | undefined,
  b: readonly AvailabilityRange[] | null | undefined,
) {
  return (
    a === b ||
    JSON.stringify(normalizeAvailabilityRanges(a)) ===
      JSON.stringify(normalizeAvailabilityRanges(b))
  )
}

/** What the hidden input submits: the normalized ranges as JSON, `''` for none. */
export function getAvailabilityFormValue(value: readonly AvailabilityRange[] | null | undefined) {
  const ranges = normalizeAvailabilityRanges(value)
  return ranges.length ? JSON.stringify(ranges) : ''
}

/** How much of `start` to `end` the merged intervals cover. */
function coverage(intervals: readonly Interval[] | undefined, start: number, end: number) {
  let partial = false
  for (const interval of intervals ?? []) {
    if (interval.start <= start && interval.end >= end) return 'full'
    if (interval.start < end && interval.end > start) partial = true
  }
  return partial ? 'partial' : 'none'
}

// ---------------------------------------------------------------------------------------------
// The model
// ---------------------------------------------------------------------------------------------

export interface AvailabilityGridDay {
  day: AvailabilityDay
  index: number
  /** The visible name: `Mon`, or `Mon, Dec 21` for a date. */
  short: string
  /** The full name: `Monday`, or `Monday, December 21, 2026`. */
  long: string
}

export interface AvailabilityGridRow {
  /** The slot's start, `HH:mm`. */
  time: string
  /** The slot's end, `HH:mm` or `24:00`. */
  end: string
  index: number
  /** The start in the locale's format. */
  label: string
  /** The slot starts on the hour. */
  hourStart: boolean
}

/** What a Grid's function child gets. */
export interface AvailabilityGridLayout {
  days: AvailabilityGridDay[]
  rows: AvailabilityGridRow[]
}

export interface AvailabilityGridInput {
  value: readonly AvailabilityRange[] | null | undefined
  days?: readonly AvailabilityDay[] | undefined
  locale: string
  /** 0 (Sunday) to 6. The locale's when missing. */
  firstDayOfWeek?: number | undefined
  minTime?: string | undefined
  maxTime?: string | undefined
  slotDuration?: number | undefined
  isSlotUnavailable?: AvailabilityIsSlotUnavailable | undefined
  responses?: readonly AvailabilityResponse[] | undefined
  levels?: number | undefined
  getLevel?: AvailabilityGetLevel | undefined
  readOnly?: boolean | undefined
  disabled?: boolean | undefined
  labels?: Partial<AvailabilityGridLabels> | undefined
  /** Right to left; the locale decides when missing. */
  rtl?: boolean | undefined
}

export interface AvailabilityGridModel extends AvailabilityGridLayout {
  input: AvailabilityGridInput
  layout: AvailabilityGridLayout
  /** What the layout is made of. */
  layoutKey: string
  value: AvailabilityRange[]
  labels: AvailabilityGridLabels
  rtl: boolean
  levels: number
  /** Whether the value can be changed. */
  editable: boolean
  /** The column of each day and the row of each start. */
  dayIndex: ReadonlyMap<AvailabilityDay, number>
  rowIndex: ReadonlyMap<string, number>
  /** The minutes of each row. */
  bounds: readonly Interval[]
  /** The slot the tab stop starts on: the first selected one, else the first. */
  initialSlot: AvailabilitySlot | null
  /** The value's minutes by day. */
  intervals: ReadonlyMap<AvailabilityDay, readonly Interval[]>
  /** Each response's minutes by day; `null` without `responses`. */
  responses: readonly { source: AvailabilityResponse; days: Days }[] | null
}

/** A slot by its column and row. */
export interface AvailabilitySlot {
  day: number
  row: number
}

export const isSameAvailabilitySlot = (a: AvailabilitySlot | null, b: AvailabilitySlot | null) =>
  a === b || (a !== null && b !== null && a.day === b.day && a.row === b.row)

const layouts = new Map<string, AvailabilityGridLayout>()
const LAYOUTS_KEPT = 32

function dayTexts(locale: string, day: AvailabilityDay) {
  if (typeof day === 'number') {
    return {
      short: getWeekdayName(locale, day, 'short'),
      long: getWeekdayName(locale, day, 'long'),
    }
  }
  const short = getWallClockFormatter(locale, { weekday: 'short', month: 'short', day: 'numeric' })
  return { short: short.format(toWallClock(day)), long: formatFullDate(locale, day) }
}

function getWindow(input: AvailabilityGridInput) {
  const min = parseTimeOfDay(input.minTime ?? AVAILABILITY_GRID_DEFAULTS.minTime)
  const max = parseTimeOfDay(input.maxTime ?? AVAILABILITY_GRID_DEFAULTS.maxTime)
  const valid = min !== null && max !== null && min < max
  const duration = Math.round(Number(input.slotDuration ?? AVAILABILITY_GRID_DEFAULTS.slotDuration))
  return {
    valid,
    min: valid ? min : 0,
    max: valid ? max : DAY_MINUTES,
    duration: duration > 0 ? duration : AVAILABILITY_GRID_DEFAULTS.slotDuration,
  }
}

function getDays(input: AvailabilityGridInput): AvailabilityDay[] {
  if (input.days) return Array.from(new Set(input.days.filter(isAvailabilityDay)))
  const first = isAvailabilityDay(input.firstDayOfWeek)
    ? (input.firstDayOfWeek as number)
    : getWeekInfo(input.locale).firstDay
  return Array.from({ length: 7 }, (_, offset) => ((first + offset) % 7) as Weekday)
}

/** The same object while what it is made of holds, so a renderer keeps its cells and their focus. */
function getLayout(
  input: AvailabilityGridInput,
  previous: AvailabilityGridModel | null | undefined,
): Pick<AvailabilityGridModel, 'layout' | 'layoutKey'> {
  const { min, max, duration } = getWindow(input)
  const days = getDays(input)
  const layoutKey = [input.locale, min, max, duration, ...days].join('|')
  const kept = previous?.layoutKey === layoutKey ? previous.layout : layouts.get(layoutKey)
  if (kept) return { layout: kept, layoutKey }
  const layout: AvailabilityGridLayout = {
    days: days.map((day, index) => ({ day, index, ...dayTexts(input.locale, day) })),
    rows: Array.from({ length: Math.ceil((max - min) / duration) }, (_, index) => {
      const start = min + index * duration
      return {
        time: toTimeOfDay(start),
        end: toTimeOfDay(Math.min(max, start + duration)),
        index,
        label: formatTimeOfDay(input.locale, start),
        hourStart: start % 60 === 0,
      }
    }),
  }
  if (layouts.size >= LAYOUTS_KEPT) layouts.clear()
  layouts.set(layoutKey, layout)
  return { layout, layoutKey }
}

/** The model of the input; `previous` lends its layout and what the same responses were read as. */
export function resolveAvailabilityGridModel(
  input: AvailabilityGridInput,
  previous?: AvailabilityGridModel | null,
): AvailabilityGridModel {
  const { layout, layoutKey } = getLayout(input, previous)
  const same = previous && previous.layout === layout ? previous : null
  const intervals = toDays(input.value)
  const model: AvailabilityGridModel = {
    input,
    layout,
    layoutKey,
    days: layout.days,
    rows: layout.rows,
    value: toRanges(intervals),
    labels: getAvailabilityGridLabels(input.labels),
    rtl: input.rtl ?? isLocaleRtl(input.locale),
    levels: getHeatLevelCount(input.levels),
    editable: !input.readOnly && !input.disabled,
    dayIndex: same?.dayIndex ?? new Map(layout.days.map(({ day, index }) => [day, index])),
    rowIndex: same?.rowIndex ?? new Map(layout.rows.map(({ time, index }) => [time, index])),
    bounds:
      same?.bounds ??
      layout.rows.map(({ time, end }) => ({
        start: parseTimeOfDay(time)!,
        end: parseTimeOfDay(end)!,
      })),
    initialSlot: null,
    intervals,
    responses:
      previous && previous.input.responses === input.responses
        ? previous.responses
        : (input.responses?.map((source) => ({ source, days: toDays(source.value) })) ?? null),
  }
  model.initialSlot = getInitialSlot(model)
  return model
}

/** The development warnings of the model's input. */
export function getAvailabilityGridWarnings(model: AvailabilityGridModel): string[] {
  const { input } = model
  const out: string[] = []
  const invalid = (Array.isArray(input.value) ? input.value : []).filter(
    (range) => !toInterval(range as AvailabilityRange),
  )
  if (invalid.length) {
    out.push(AVAILABILITY_GRID_WARNINGS.value.replace('{ranges}', () => JSON.stringify(invalid)))
  }
  const refused = input.days?.filter(
    (day, index, days) => !isAvailabilityDay(day) || days.indexOf(day) !== index,
  )
  if (refused?.length) {
    out.push(AVAILABILITY_GRID_WARNINGS.days.replace('{days}', () => JSON.stringify(refused)))
  }
  const { valid, min, max, duration } = getWindow(input)
  if (!valid) {
    out.push(
      formatPaginationLabel(AVAILABILITY_GRID_WARNINGS.window, {
        min: String(input.minTime),
        max: String(input.maxTime),
      }),
    )
  }
  if (!(Number(input.slotDuration ?? duration) > 0) || (max - min) % duration !== 0) {
    out.push(
      formatPaginationLabel(AVAILABILITY_GRID_WARNINGS.slot, {
        min: toTimeOfDay(min),
        max: toTimeOfDay(max),
        duration: String(input.slotDuration),
      }),
    )
  }
  if (!(Math.floor(Number(input.levels ?? HEAT_LEVELS)) >= 2)) {
    out.push(AVAILABILITY_GRID_WARNINGS.levels)
  }
  if (input.getLevel && model.responses) {
    const counts = Array.from({ length: model.responses.length + 1 }, (_, count) => count)
    const clamped = counts.filter((count) => getAvailabilityLevel(model, count).clamped)
    if (clamped.length) {
      out.push(
        formatPaginationLabel(AVAILABILITY_GRID_WARNINGS.getLevel, {
          top: model.levels - 1,
          counts: clamped.join(', '),
        }),
      )
    }
  }
  return out
}

// ---------------------------------------------------------------------------------------------
// Slots
// ---------------------------------------------------------------------------------------------

/** The slot of a day and a start; `null` when the grid does not show it. */
export function getAvailabilitySlot(
  model: AvailabilityGridModel,
  day: unknown,
  time: unknown,
): AvailabilitySlot | null {
  const column = model.dayIndex.get(day as AvailabilityDay)
  const row = model.rowIndex.get(time as string)
  return column === undefined || row === undefined ? null : { day: column, row }
}

/** The slot as a string, for a state keyed by slot. */
export const getAvailabilitySlotKey = (slot: AvailabilitySlot) => `${slot.day}:${slot.row}`

const rangeOf = (
  model: AvailabilityGridModel,
  { day, row }: AvailabilitySlot,
): AvailabilityRange => ({
  day: model.days[day].day,
  start: model.rows[row].time,
  end: model.rows[row].end,
})

const slotCoverage = (
  model: AvailabilityGridModel,
  days: ReadonlyMap<AvailabilityDay, readonly Interval[]>,
  slot: AvailabilitySlot,
) => {
  const { start, end } = model.bounds[slot.row]
  return coverage(days.get(model.days[slot.day].day), start, end)
}

export const isAvailabilitySlotUnavailable = (
  model: AvailabilityGridModel,
  { day, row }: AvailabilitySlot,
) => Boolean(model.input.isSlotUnavailable?.(model.days[day].day, model.rows[row].time))

/** Whether the value covers the whole slot. */
export const isAvailabilitySlotSelected = (model: AvailabilityGridModel, slot: AvailabilitySlot) =>
  slotCoverage(model, model.intervals, slot) === 'full'

/** Who is free for the whole slot. */
export const getAvailabilitySlotResponses = (
  model: AvailabilityGridModel,
  slot: AvailabilitySlot,
): AvailabilityResponse[] =>
  (model.responses ?? []).flatMap(({ source, days }) =>
    slotCoverage(model, days, slot) === 'full' ? [source] : [],
  )

export interface AvailabilitySlotState {
  day: AvailabilityDay
  time: string
  end: string
  selected: boolean
  /** The value covers part of the slot. */
  partial: boolean
  unavailable: boolean
  /** The first and the last slot of a selected block of the day. */
  rangeStart: boolean
  rangeEnd: boolean
  hourStart: boolean
  /** How many people are free, and the level of that; `null` without `responses`. */
  count: number | null
  level: number | null
}

/** The level of a count; `clamped` tells that `getLevel` returned one outside. */
export const getAvailabilityLevel = (model: AvailabilityGridModel, count: number) =>
  getHeatLevel(count, model.responses?.length ?? 0, model.levels, model.input.getLevel)

export function getAvailabilitySlotState(
  model: AvailabilityGridModel,
  slot: AvailabilitySlot,
): AvailabilitySlotState {
  const { day, row } = slot
  const covered = slotCoverage(model, model.intervals, slot)
  const selected = covered === 'full'
  const beside = (next: number) =>
    selected && Boolean(model.rows[next]) && isAvailabilitySlotSelected(model, { day, row: next })
  const count = model.responses ? getAvailabilitySlotResponses(model, slot).length : null
  const { start, end } = rangeOf(model, slot)
  return {
    day: model.days[day].day,
    time: start,
    end,
    selected,
    partial: covered === 'partial',
    unavailable: isAvailabilitySlotUnavailable(model, slot),
    rangeStart: selected && !beside(row - 1),
    rangeEnd: selected && !beside(row + 1),
    hourStart: model.rows[row].hourStart,
    count,
    level: count === null ? null : getAvailabilityLevel(model, count).level,
  }
}

function getInitialSlot(model: AvailabilityGridModel): AvailabilitySlot | null {
  if (!model.days.length || !model.rows.length) return null
  for (const { index: day } of model.days) {
    for (const { index: row } of model.rows) {
      if (isAvailabilitySlotSelected(model, { day, row })) return { day, row }
    }
  }
  return { day: 0, row: 0 }
}

// ---------------------------------------------------------------------------------------------
// Painting
// ---------------------------------------------------------------------------------------------

/** The slots between two slots, columns by rows; both ends are in it, whichever comes first. */
export interface AvailabilityRectangle {
  firstDay: number
  lastDay: number
  firstRow: number
  lastRow: number
}

export const getAvailabilityRectangle = (
  a: AvailabilitySlot,
  b: AvailabilitySlot,
): AvailabilityRectangle => ({
  firstDay: Math.min(a.day, b.day),
  lastDay: Math.max(a.day, b.day),
  firstRow: Math.min(a.row, b.row),
  lastRow: Math.max(a.row, b.row),
})

/** A whole column, a whole row, or the whole grid. */
export const getAvailabilityBand = (
  model: AvailabilityGridModel,
  { day, row }: { day?: number | undefined; row?: number | undefined },
): AvailabilityRectangle => ({
  firstDay: day ?? 0,
  lastDay: day ?? model.days.length - 1,
  firstRow: row ?? 0,
  lastRow: row ?? model.rows.length - 1,
})

/** The slots of the rectangle that can be painted. */
export function getAvailabilityRectangleSlots(
  model: AvailabilityGridModel,
  rectangle: AvailabilityRectangle,
): AvailabilitySlot[] {
  const slots: AvailabilitySlot[] = []
  for (let day = rectangle.firstDay; day <= rectangle.lastDay; day += 1) {
    for (let row = rectangle.firstRow; row <= rectangle.lastRow; row += 1) {
      if (!isAvailabilitySlotUnavailable(model, { day, row })) slots.push({ day, row })
    }
  }
  return slots
}

/** Whether all, some or none of the rectangle's paintable slots are selected. */
export function getAvailabilityRectangleSelection(
  model: AvailabilityGridModel,
  rectangle: AvailabilityRectangle,
): 'all' | 'some' | 'none' {
  let selected = 0
  let some = false
  const slots = getAvailabilityRectangleSlots(model, rectangle)
  for (const slot of slots) {
    const covered = slotCoverage(model, model.intervals, slot)
    if (covered === 'full') selected += 1
    if (covered !== 'none') some = true
  }
  if (slots.length > 0 && selected === slots.length) return 'all'
  return some ? 'some' : 'none'
}

/** What painting the rectangle does: with `auto`, it removes one that is all selected. */
export const getAvailabilityPaint = (
  model: AvailabilityGridModel,
  mode: AvailabilityPaintMode,
  rectangle: AvailabilityRectangle,
): AvailabilityPaint =>
  mode === 'add' || mode === 'remove'
    ? mode
    : getAvailabilityRectangleSelection(model, rectangle) === 'all'
      ? 'remove'
      : 'add'

/**
 * `value` with the rectangle's slots added or removed, unavailable ones skipped. Only the minutes
 * of those slots change: minutes off the slots or outside the times shown stay.
 */
export function paintAvailability(
  model: AvailabilityGridModel,
  value: readonly AvailabilityRange[],
  rectangle: AvailabilityRectangle,
  paint: AvailabilityPaint,
): AvailabilityRange[] {
  const ranges = getAvailabilityRectangleSlots(model, rectangle).map((slot) => rangeOf(model, slot))
  return paint === 'add'
    ? addAvailabilityRanges(value, ranges)
    : removeAvailabilityRanges(value, ranges)
}

// ---------------------------------------------------------------------------------------------
// Keys
// ---------------------------------------------------------------------------------------------

/** Where focus is: a slot, a day's header (`row` -1) or a time's header (`day` -1). */
export type AvailabilityPosition = AvailabilitySlot

/** How many rows PageUp and PageDown move: an hour. */
export const getAvailabilityPageRows = (model: AvailabilityGridModel) =>
  Math.max(1, Math.round(60 / getWindow(model.input).duration))

/**
 * Where a key moves focus: `null` for a key that moves nothing here. `headers` lets the arrows
 * reach the headers from the first row and column.
 */
export function getAvailabilityKeyTarget(
  model: AvailabilityGridModel,
  from: AvailabilityPosition,
  key: string,
  { ctrlKey = false, headers = false }: { ctrlKey?: boolean; headers?: boolean } = {},
): AvailabilityPosition | null {
  const lastDay = model.days.length - 1
  const lastRow = model.rows.length - 1
  const firstDay = headers && from.row !== -1 ? -1 : 0
  const firstRow = headers && from.day !== -1 ? -1 : 0
  const clamp = (day: number, row: number): AvailabilityPosition => ({
    day: Math.min(lastDay, Math.max(firstDay, day)),
    row: Math.min(lastRow, Math.max(firstRow, row)),
  })
  const { day, row } = from
  const horizontal = key === 'ArrowLeft' || key === 'ArrowRight'
  if (ctrlKey && key !== 'Home' && key !== 'End') return null
  if (horizontal) return clamp(day + ((key === 'ArrowRight') === !model.rtl ? 1 : -1), row)
  switch (key) {
    case 'ArrowUp':
      return clamp(day, row - 1)
    case 'ArrowDown':
      return clamp(day, row + 1)
    case 'PageUp':
      return { day, row: Math.max(Math.min(row, 0), row - getAvailabilityPageRows(model)) }
    case 'PageDown':
      return clamp(day, row + getAvailabilityPageRows(model))
    case 'Home':
      return ctrlKey ? { day: 0, row: 0 } : { day: 0, row }
    case 'End':
      return ctrlKey ? { day: lastDay, row: lastRow } : { day: lastDay, row }
    default:
      return null
  }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

/** A slot's name: the day and the times, and how many are free with `responses`. */
export function getAvailabilitySlotLabel(model: AvailabilityGridModel, slot: AvailabilitySlot) {
  const { labels, input } = model
  const { start, end } = rangeOf(model, slot)
  const parts = [
    formatPaginationLabel(labels.cell, {
      day: model.days[slot.day].long,
      start: formatTimeOfDay(input.locale, start),
      end: formatTimeOfDay(input.locale, end),
    }),
  ]
  if (model.responses) {
    parts.push(
      formatPaginationLabel(labels.count, {
        count: formatHeatNumber(input.locale, getAvailabilitySlotResponses(model, slot).length),
        total: formatHeatNumber(input.locale, model.responses.length),
      }),
    )
  }
  return parts.filter(Boolean).join(', ')
}

const namesOf = (responses: readonly AvailabilityResponse[]) =>
  responses.flatMap(({ label }) => (label ? [label] : [])).join(', ')

/** Who is free in a slot, the description of its name; `undefined` when no one is named. */
export const getAvailabilitySlotDescription = (
  model: AvailabilityGridModel,
  slot: AvailabilitySlot,
) => namesOf(getAvailabilitySlotResponses(model, slot)) || undefined

/** The status text of a painted rectangle; `''` for one slot, whose own state says it. */
export function getAvailabilityPaintStatus(
  model: AvailabilityGridModel,
  rectangle: AvailabilityRectangle,
  paint: AvailabilityPaint,
) {
  const { labels, days, rows, input } = model
  if (getAvailabilityRectangleSlots(model, rectangle).length < 2) return ''
  const first = days[rectangle.firstDay].long
  const last = days[rectangle.lastDay].long
  return formatPaginationLabel(paint === 'add' ? labels.added : labels.removed, {
    days: first === last ? first : formatPaginationLabel(labels.days, { start: first, end: last }),
    start: formatTimeOfDay(input.locale, rows[rectangle.firstRow].time),
    end: formatTimeOfDay(input.locale, rows[rectangle.lastRow].end),
  })
}

/** What ActiveCell shows: the slot under the pointer or with focus. */
export interface AvailabilityActiveCell extends AvailabilitySlotState {
  /** How many answered. */
  total: number
  /** Who is free. */
  available: readonly AvailabilityResponse[]
  text: string
}

export function getAvailabilityActiveCell(
  model: AvailabilityGridModel,
  slot: AvailabilitySlot | null,
): AvailabilityActiveCell | null {
  if (!slot || !model.days[slot.day] || !model.rows[slot.row]) return null
  const state = getAvailabilitySlotState(model, slot)
  const available = getAvailabilitySlotResponses(model, slot)
  const names = namesOf(available)
  const text = [getAvailabilitySlotLabel(model, slot)]
  if (state.unavailable && model.labels.unavailable) text.push(model.labels.unavailable)
  return {
    ...state,
    total: model.responses?.length ?? 0,
    available,
    text: text.join(', ') + (names ? `: ${names}` : ''),
  }
}

export interface AvailabilityLegendLevel extends HeatLegendLevel {
  text: string
}

/** The levels with the counts they cover and their texts. */
export function getAvailabilityLegend(model: AvailabilityGridModel): AvailabilityLegendLevel[] {
  const { labels, levels, input } = model
  const format = (value: number) => formatHeatNumber(input.locale, value)
  return getHeatLegend({
    levels,
    max: model.responses?.length ?? 0,
    integer: true,
    getLevel: input.getLevel,
  }).map((entry) => {
    const { level, min, max } = entry
    if (level === 0) return { ...entry, text: labels.levelEmpty }
    if (entry.empty) return { ...entry, text: '' }
    if (min === null || max === null) return { ...entry, text: format(level) }
    if (min === max) return { ...entry, text: format(min) }
    return {
      ...entry,
      text: formatPaginationLabel(labels.level, { min: format(min), max: format(max) }),
    }
  })
}

// ---------------------------------------------------------------------------------------------
// Attributes
// ---------------------------------------------------------------------------------------------

const flag = (value: boolean) => (value ? '' : undefined)

/** What the renderer adds to a slot's own state. */
export interface AvailabilitySlotInteraction {
  tabStop: boolean
  highlighted: boolean
  preview: AvailabilityPaint | null
}

/**
 * A Cell's attributes. `aria-selected` is on every slot that can be painted, and on a read-only
 * grid's while it has no `responses` to read out in its place.
 */
export function getAvailabilityCellAttributes(
  model: AvailabilityGridModel,
  slot: AvailabilitySlot,
  { tabStop, highlighted, preview }: AvailabilitySlotInteraction,
): Record<string, string | undefined> {
  const state = getAvailabilitySlotState(model, slot)
  const { readOnly, disabled } = model.input
  const readsSelection = !state.unavailable && !(readOnly && model.responses)
  return {
    role: 'gridcell',
    tabindex: disabled ? undefined : tabStop ? '0' : '-1',
    'aria-label': getAvailabilitySlotLabel(model, slot),
    'aria-description': getAvailabilitySlotDescription(model, slot),
    'aria-selected': readsSelection ? String(state.selected) : undefined,
    'aria-disabled': state.unavailable ? 'true' : undefined,
    'data-day': String(state.day),
    'data-time': state.time,
    'data-selected': flag(state.selected),
    'data-partial': flag(state.partial),
    'data-preview': preview && !state.unavailable ? preview : undefined,
    'data-unavailable': flag(state.unavailable),
    'data-highlighted': flag(highlighted),
    'data-range-start': flag(state.rangeStart),
    'data-range-end': flag(state.rangeEnd),
    'data-hour-start': flag(state.hourStart),
    'data-level': state.level === null ? undefined : String(state.level),
    style: state.level === null ? undefined : `--availability-grid-level: ${state.level}`,
  }
}

export const AVAILABILITY_CELL_ATTRIBUTES = [
  'role',
  'tabindex',
  'aria-label',
  'aria-description',
  'aria-selected',
  'aria-disabled',
  'data-day',
  'data-time',
  'data-selected',
  'data-partial',
  'data-preview',
  'data-unavailable',
  'data-highlighted',
  'data-range-start',
  'data-range-end',
  'data-hour-start',
  'data-level',
  'style',
]
