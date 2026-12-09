import type { ChangeEventDetails } from './events'
import type { StateAttributesMapping } from './props'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of Timer (decision 59, `docs/design/log/timer.md`): the run's value and its
 * actions, the shown time, its units and texts, the scheduling delays and the milestones. Core
 * never reads the clock; `now` is always an argument. The timers, the visibility listeners and
 * the status region are dom's `TimerController`.
 */

export type TimerMode = 'countdown' | 'stopwatch'

export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed'

export type TimerUnit = 'weeks' | 'days' | 'hours' | 'minutes' | 'seconds' | 'milliseconds'

export type TimerLargestUnit = Exclude<TimerUnit, 'milliseconds'>

export type TimerAction = 'toggle' | 'start' | 'pause' | 'resume' | 'reset' | 'restart' | 'add'

export type TimerValueChangeReason = 'trigger-press' | 'imperative-action' | 'complete'

export type TimerUnitDisplay = 'long' | 'short' | 'narrow'

export type TimerTarget = Date | number | string

export interface TimerValue {
  /** Milliseconds run before `startedAt`. */
  elapsed: number
  /** Wall-clock timestamp of the current run's start; `null` when not running. */
  startedAt: number | null
}

export interface TimerTime {
  /** The shown time in ms, quantised to `interval`; negative in a countdown's overtime. */
  total: number
  negative: boolean
  /** Balanced from `largestUnit`, absolute; units above it are 0. */
  weeks: number
  days: number
  hours: number
  minutes: number
  seconds: number
  milliseconds: number
}

export interface TimerLabels {
  start: string
  pause: string
  resume: string
  reset: string
  restart: string
  /** `{time}`: the amount's long form. */
  add: string
  /** Announced at completion; `''` announces nothing. */
  completed: string
  /** A countdown milestone; `''` announces nothing. */
  remaining: string
  /** A stopwatch milestone; `''` announces nothing. */
  elapsed: string
  /** The spoken text past the end. */
  overtime: string
}

export interface TimerRootActions {
  start(): void
  pause(): void
  resume(): void
  toggle(): void
  reset(): void
  restart(): void
  add(amount: number): void
  getTime(): TimerTime
  getValue(): TimerValue
}

export interface TimerState {
  status: TimerStatus
  mode: TimerMode
  /** Past the end with `overtime` on. */
  overtime: boolean
  disabled: boolean
  /** A `target` countdown before mount: no time is drawn. */
  pending: boolean
}

export type TimerValueChangeEventDetails = ChangeEventDetails<TimerValueChangeReason>

export interface TimerCompleteEventDetails {
  reason: 'complete'
  event: Event
  /** How many ms after the end the completion fired. */
  overdue: number
}

/** The timing a run's shown time depends on; `target` parsed, `duration` absent with one. */
export interface TimerClockOptions {
  mode: TimerMode
  duration: number | undefined
  target: number | null
  overtime: boolean
}

/** Largest delay `setTimeout` holds; a longer one runs at once. Shared with Clipboard. */
export const TIMER_MAX_DELAY = 2147483647

export const DEFAULT_TIMER_VALUE: TimerValue = { elapsed: 0, startedAt: null }

export const DEFAULT_TIMER_LABELS: TimerLabels = {
  start: 'Start',
  pause: 'Pause',
  resume: 'Resume',
  reset: 'Reset',
  restart: 'Restart',
  add: 'Add {time}',
  completed: 'Time is up',
  remaining: '{time} left',
  elapsed: '{time} elapsed',
  overtime: '{time} over',
}

export const TIMER_UNITS: readonly TimerUnit[] = [
  'weeks',
  'days',
  'hours',
  'minutes',
  'seconds',
  'milliseconds',
]

const UNIT_MS: Record<TimerUnit, number> = {
  weeks: 604800000,
  days: 86400000,
  hours: 3600000,
  minutes: 60000,
  seconds: 1000,
  milliseconds: 1,
}

const INTL_UNITS: Record<TimerUnit, string> = {
  weeks: 'week',
  days: 'day',
  hours: 'hour',
  minutes: 'minute',
  seconds: 'second',
  milliseconds: 'millisecond',
}

const DEFAULT_INTERVAL = 1000

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export function getTimerLabels(labels: Partial<TimerLabels> | undefined): TimerLabels {
  return mergeTagListLabels(DEFAULT_TIMER_LABELS, labels)
}

/** `template` with every `{time}` replaced. */
export function formatTimerLabel(template: string, time: string) {
  return template.split('{time}').join(time)
}

/** `target` as a timestamp; `null` when absent or not a date. */
export function parseTimerTarget(target: TimerTarget | null | undefined): number | null {
  if (target == null) {
    return null
  }
  let ms: number
  if (typeof target === 'number') {
    ms = target
  } else if (typeof target === 'string') {
    ms = Date.parse(target)
  } else {
    ms = target.getTime()
  }
  return Number.isFinite(ms) ? ms : null
}

export function isValidTimerInterval(interval: number | undefined) {
  return typeof interval === 'number' && Number.isFinite(interval) && interval > 0
}

/** `interval`, or `1000` when it is not a positive finite number. */
export function normalizeTimerInterval(interval: number | undefined) {
  return isValidTimerInterval(interval) ? (interval as number) : DEFAULT_INTERVAL
}

/** The milliseconds run: `elapsed` plus the running span since `startedAt`. */
export function getTimerElapsed(value: TimerValue, now: number) {
  return value.elapsed + (value.startedAt === null ? 0 : Math.max(0, now - value.startedAt))
}

/**
 * The time a run stands for, before quantising and clamping: the time left of a countdown (to
 * `target` or of `duration`), the time elapsed of a stopwatch.
 */
export function getTimerRawMs(options: TimerClockOptions, value: TimerValue, now: number) {
  if (options.target !== null) {
    return options.target - now
  }
  const elapsed = getTimerElapsed(value, now)
  return options.mode === 'countdown' ? (options.duration ?? 0) - elapsed : elapsed
}

/** Whether `ms` (a raw time) has reached the end: zero, or a stopwatch's `duration`. */
export function isTimerEnded(ms: number, options: TimerClockOptions) {
  if (options.mode === 'countdown' || options.target !== null) {
    return ms <= 0
  }
  return options.duration !== undefined && ms >= options.duration
}

/** A countdown rounded up to `interval`, a stopwatch down. */
export function quantizeTimerMs(ms: number, interval: number, mode: TimerMode) {
  const steps = mode === 'countdown' ? Math.ceil(ms / interval) : Math.floor(ms / interval)
  const quantized = steps * interval
  return quantized === 0 ? 0 : quantized
}

/**
 * The shown time of a raw time: quantised, and held at the end once reached without `overtime`.
 */
export function getTimerShownMs(ms: number, options: TimerClockOptions & { interval: number }) {
  const countdown = options.mode === 'countdown' || options.target !== null
  if (!options.overtime && isTimerEnded(ms, options)) {
    return countdown ? 0 : (options.duration as number)
  }
  return quantizeTimerMs(ms, options.interval, countdown ? 'countdown' : 'stopwatch')
}

/** The guarded raw time: while running it never moves backwards. */
export function guardTimerMs(previous: number | null, next: number, mode: TimerMode) {
  if (previous === null) {
    return next
  }
  return mode === 'countdown' ? Math.min(previous, next) : Math.max(previous, next)
}

/** The status of a run, from whether it has ended and whether it is running. */
export function getTimerStatus(options: {
  ended: boolean
  running: boolean
  elapsed: number
  target: boolean
}): TimerStatus {
  if (options.ended) {
    return 'completed'
  }
  if (options.running) {
    return 'running'
  }
  if (options.target || options.elapsed !== 0) {
    return 'paused'
  }
  return 'idle'
}

/** The action `toggle` performs in `status`; `null` when it does not apply. */
export function getTimerToggleAction(
  status: TimerStatus,
  target: boolean,
): Exclude<TimerAction, 'toggle' | 'add' | 'reset'> | null {
  if (status === 'running') {
    return 'pause'
  }
  if (status === 'paused') {
    return 'resume'
  }
  if (target) {
    return null
  }
  return status === 'idle' ? 'start' : 'restart'
}

/** Whether `action` applies in `status` (the Trigger availability table). */
export function isTimerActionAvailable(
  action: TimerAction,
  status: TimerStatus,
  options: { mode: TimerMode; target: boolean },
) {
  switch (action) {
    case 'toggle':
      return getTimerToggleAction(status, options.target) !== null
    case 'start':
      return !options.target && status === 'idle'
    case 'pause':
      return status === 'running'
    case 'resume':
      return status === 'paused'
    case 'reset':
      return !options.target && status !== 'idle'
    case 'restart':
      return !options.target
    case 'add':
      return (
        !options.target &&
        options.mode === 'countdown' &&
        (status === 'running' || status === 'paused')
      )
    default:
      return false
  }
}

/**
 * The value after `action` at `now`; `null` when the action does not apply. A `target` countdown
 * has no value to change: its pause is the controller's.
 */
export function applyTimerAction(
  value: TimerValue,
  action: TimerAction,
  now: number,
  options: { mode: TimerMode; target: boolean; status: TimerStatus; amount?: number },
): TimerValue | null {
  if (options.target || !isTimerActionAvailable(action, options.status, options)) {
    return null
  }
  const resolved = action === 'toggle' ? getTimerToggleAction(options.status, false)! : action
  switch (resolved) {
    case 'start':
    case 'resume':
      return { elapsed: value.elapsed, startedAt: now }
    case 'pause':
      return { elapsed: getTimerElapsed(value, now), startedAt: null }
    case 'reset':
      return { elapsed: 0, startedAt: null }
    case 'restart':
      return { elapsed: 0, startedAt: now }
    case 'add': {
      const amount = options.amount ?? 0
      if (!Number.isFinite(amount)) {
        return null
      }
      return { elapsed: value.elapsed - amount, startedAt: value.startedAt }
    }
    default:
      return null
  }
}

/** The smallest unit the shown time has, from `interval`. */
export function getTimerSmallestUnit(interval: number): TimerUnit {
  if (interval >= UNIT_MS.days) {
    return 'days'
  }
  if (interval >= UNIT_MS.hours) {
    return 'hours'
  }
  if (interval >= UNIT_MS.minutes) {
    return 'minutes'
  }
  if (interval >= UNIT_MS.seconds) {
    return 'seconds'
  }
  return 'milliseconds'
}

/** The fractional digits of the seconds: 1 (100 to 999), 2 (10 to 99), 3 (under 10), else 0. */
export function getTimerFractionDigits(interval: number) {
  if (interval >= 1000) {
    return 0
  }
  if (interval >= 100) {
    return 1
  }
  return interval >= 10 ? 2 : 3
}

/** `ms` (absolute) balanced from `largestUnit` down to milliseconds. */
export function getTimerUnits(ms: number, largestUnit: TimerLargestUnit): TimerTime {
  const time: TimerTime = {
    total: ms === 0 ? 0 : ms,
    negative: ms < 0,
    weeks: 0,
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    milliseconds: 0,
  }
  let rest = Math.abs(ms)
  for (let index = TIMER_UNITS.indexOf(largestUnit); index < TIMER_UNITS.length; index += 1) {
    const unit = TIMER_UNITS[index]
    const amount = unit === 'milliseconds' ? rest : Math.floor(rest / UNIT_MS[unit])
    time[unit] = amount
    rest -= amount * UNIT_MS[unit]
  }
  return time
}

/**
 * The units the digital text shows, largest first: from the larger of minutes and the largest
 * non-zero unit of `referenceMs`, capped by `largestUnit`, down to `smallest`.
 */
export function getTimerShownUnits(
  referenceMs: number,
  smallest: TimerUnit,
  largestUnit: TimerLargestUnit,
): TimerUnit[] {
  const reference = getTimerUnits(referenceMs, largestUnit)
  let top = TIMER_UNITS.indexOf('minutes')
  for (let index = 0; index < top; index += 1) {
    if (reference[TIMER_UNITS[index]] !== 0) {
      top = index
      break
    }
  }
  const bottom = TIMER_UNITS.indexOf(smallest)
  top = Math.min(Math.max(top, TIMER_UNITS.indexOf(largestUnit)), bottom)
  return TIMER_UNITS.slice(top, bottom + 1)
}

function localeKey(locale: Intl.LocalesArgument) {
  if (Array.isArray(locale)) {
    return locale.map(String).join(',')
  }
  return locale == null ? '' : String(locale)
}

/** The locale formatting uses: the runtime's when none is given, read each time. */
export function resolveTimerLocale(locale: Intl.LocalesArgument | undefined): string {
  if (locale != null && localeKey(locale) !== '') {
    return localeKey(locale)
  }
  try {
    return new Intl.NumberFormat().resolvedOptions().locale
  } catch {
    return 'en-US'
  }
}

const formatterCache = new Map<string, object>()

function cached<T extends object>(
  kind: string,
  locale: string,
  options: object,
  create: (locale: string) => T,
): T {
  const key = `${kind}|${locale}|${JSON.stringify(options)}`
  let formatter = formatterCache.get(key) as T | undefined
  if (!formatter) {
    try {
      formatter = create(locale)
    } catch {
      formatter = create('en-US')
    }
    formatterCache.set(key, formatter)
  }
  return formatter
}

function numberFormat(locale: string, options: Intl.NumberFormatOptions) {
  return cached('number', locale, options, (l) => new Intl.NumberFormat(l, options))
}

function listFormat(locale: string, style: 'long' | 'short') {
  const options = { type: 'unit', style } as const
  return cached('list', locale, options, (l) => new Intl.ListFormat(l, options))
}

function formatInteger(value: number, digits: number, locale: string) {
  return numberFormat(locale, { minimumIntegerDigits: digits, useGrouping: false }).format(value)
}

function formatUnit(value: number, unit: TimerUnit, display: TimerUnitDisplay, locale: string) {
  return numberFormat(locale, {
    style: 'unit',
    unit: INTL_UNITS[unit],
    unitDisplay: display,
    useGrouping: false,
  }).format(value)
}

/** The locale's time separator: ":" in `en`, "." in `fi`. */
export function getTimerSeparator(locale: Intl.LocalesArgument | undefined) {
  const resolved = resolveTimerLocale(locale)
  const options = {
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hourCycle: 'h23',
    timeZone: 'UTC',
  } as const
  const formatter = cached('time', resolved, options, (l) => new Intl.DateTimeFormat(l, options))
  const parts = formatter.formatToParts(new Date(Date.UTC(2000, 0, 1, 1, 4, 5)))
  const hour = parts.findIndex((part) => part.type === 'hour')
  const literal = parts[hour + 1]
  return literal?.type === 'literal' ? literal.value : ':'
}

function getMinusSign(locale: string) {
  const parts = numberFormat(locale, {}).formatToParts(-1)
  const integer = parts.findIndex((part) => part.type === 'integer')
  return parts
    .slice(0, integer)
    .map((part) => part.value)
    .join('')
}

function getDecimalSeparator(locale: string) {
  const parts = numberFormat(locale, { minimumFractionDigits: 1 }).formatToParts(1.5)
  return parts.find((part) => part.type === 'decimal')?.value ?? '.'
}

/**
 * The digital text: weeks and days in short unit words, then hours, minutes and seconds joined by
 * the locale's time separator, the first unpadded, fractional seconds after the decimal
 * separator; the locale's minus sign before a negative time. Units above `units[0]` fold into it.
 */
export function formatTimerDigital(
  time: TimerTime,
  units: readonly TimerUnit[],
  locale: Intl.LocalesArgument | undefined,
  fractionDigits = 0,
) {
  const resolved = resolveTimerLocale(locale)
  if (units.length === 0) {
    return ''
  }
  const balanced = getTimerUnits(Math.abs(time.total), units[0] as TimerLargestUnit)
  const words: string[] = []
  const digits: string[] = []
  for (const unit of units) {
    if (unit === 'weeks' || unit === 'days') {
      words.push(formatUnit(balanced[unit], unit, 'short', resolved))
    } else if (unit !== 'milliseconds') {
      digits.push(formatInteger(balanced[unit], digits.length === 0 ? 1 : 2, resolved))
    }
  }
  let clock = digits.join(getTimerSeparator(resolved))
  if (units.includes('milliseconds') && fractionDigits > 0) {
    const fraction = Math.floor(balanced.milliseconds / 10 ** (3 - fractionDigits))
    clock += getDecimalSeparator(resolved) + formatInteger(fraction, fractionDigits, resolved)
  }
  const text = listFormat(resolved, 'short').format(clock === '' ? words : [...words, clock])
  return time.total < 0 ? getMinusSign(resolved) + text : text
}

/**
 * The long form of the absolute time: each non-zero unit from weeks to seconds in its long unit
 * word, joined as a unit list; "0 seconds" when none.
 */
export function formatTimerLong(time: TimerTime, locale: Intl.LocalesArgument | undefined) {
  const resolved = resolveTimerLocale(locale)
  const parts: string[] = []
  for (const unit of TIMER_UNITS) {
    if (unit !== 'milliseconds' && time[unit] !== 0) {
      parts.push(formatUnit(time[unit], unit, 'long', resolved))
    }
  }
  if (parts.length === 0) {
    return formatUnit(0, 'seconds', 'long', resolved)
  }
  return listFormat(resolved, 'long').format(parts)
}

/** The text the Value's hidden span says: the long form, inside `labels.overtime` past zero. */
export function getTimerSpokenText(
  time: TimerTime,
  locale: Intl.LocalesArgument | undefined,
  labels: TimerLabels,
) {
  const long = formatTimerLong(time, locale)
  return time.negative ? formatTimerLabel(labels.overtime, long) : long
}

/**
 * A Segment's text: the unit's balanced value, 2-digit unless `first`, milliseconds as
 * `fractionDigits` digits (3 when `0`).
 */
export function formatTimerSegment(
  time: TimerTime,
  unit: TimerUnit,
  options: { first: boolean; fractionDigits: number; locale: Intl.LocalesArgument | undefined },
) {
  const resolved = resolveTimerLocale(options.locale)
  if (unit === 'milliseconds') {
    const digits = options.fractionDigits > 0 ? options.fractionDigits : 3
    return formatInteger(Math.floor(time.milliseconds / 10 ** (3 - digits)), digits, resolved)
  }
  return formatInteger(time[unit], options.first ? 1 : 2, resolved)
}

/** The unit's word for `value` in the locale: "minute", "minutes", "min". */
export function formatTimerUnitLabel(
  unit: TimerUnit,
  value: number,
  display: TimerUnitDisplay,
  locale: Intl.LocalesArgument | undefined,
) {
  const resolved = resolveTimerLocale(locale)
  return numberFormat(resolved, {
    style: 'unit',
    unit: INTL_UNITS[unit],
    unitDisplay: display,
    useGrouping: false,
  })
    .formatToParts(value)
    .filter((part) => part.type === 'unit')
    .map((part) => part.value)
    .join('')
}

/** The absolute time as an HTML valid duration string: `PT4M59S`, `P2DT3H4M5S`. */
export function toTimerDurationString(ms: number) {
  const time = getTimerUnits(Math.round(Math.abs(ms)), 'days')
  let result = 'P'
  if (time.days !== 0) {
    result += `${time.days}D`
  }
  let clock = ''
  if (time.hours !== 0) {
    clock += `${time.hours}H`
  }
  if (time.minutes !== 0) {
    clock += `${time.minutes}M`
  }
  if (time.seconds !== 0 || time.milliseconds !== 0 || (clock === '' && time.days === 0)) {
    const fraction = time.milliseconds === 0 ? '' : `.${String(time.milliseconds).padStart(3, '0')}`
    clock += `${time.seconds}${fraction.replace(/0+$/, '')}S`
  }
  return clock === '' ? result : `${result}T${clock}`
}

/** The ms until the shown time of `ms` changes: the next `interval` boundary. */
export function getTimerNextChangeDelay(ms: number, interval: number, mode: TimerMode) {
  const shown = quantizeTimerMs(ms, interval, mode)
  const delay = mode === 'countdown' ? ms - (shown - interval) : shown + interval - ms
  return delay > 0 ? delay : interval
}

/** The ms until the run reaches its end from the raw time `ms`; `null` when it has none. */
export function getTimerCompletionDelay(ms: number, options: TimerClockOptions) {
  if (options.mode === 'countdown' || options.target !== null) {
    return Math.max(0, ms)
  }
  return options.duration === undefined ? null : Math.max(0, options.duration - ms)
}

/** How many ms past the end the raw time `ms` is. */
export function getTimerOverdue(ms: number, options: TimerClockOptions) {
  if (options.mode === 'countdown' || options.target !== null) {
    return Math.max(0, -ms)
  }
  return Math.max(0, ms - (options.duration ?? ms))
}

/**
 * The last milestone of `announce` crossed between two shown times, or `null`: a countdown
 * crosses `m` going from above it to at or below, a stopwatch from below to at or above.
 */
export function getCrossedTimerMilestone(
  previous: number | null,
  next: number,
  announce: readonly number[],
  mode: TimerMode,
): number | null {
  if (previous === null) {
    return null
  }
  let crossed: number | null = null
  for (const milestone of announce) {
    if (mode === 'countdown') {
      if (previous > milestone && next <= milestone && (crossed === null || milestone < crossed)) {
        crossed = milestone
      }
    } else if (
      previous < milestone &&
      next >= milestone &&
      (crossed === null || milestone > crossed)
    ) {
      crossed = milestone
    }
  }
  return crossed
}

/** The status region's text for a milestone: "1 minute left", "10 minutes elapsed". */
export function getTimerMilestoneAnnouncement(
  milestone: number,
  options: {
    mode: TimerMode
    largestUnit: TimerLargestUnit
    locale: Intl.LocalesArgument | undefined
    labels: TimerLabels
  },
) {
  const template = options.mode === 'countdown' ? options.labels.remaining : options.labels.elapsed
  if (template === '') {
    return ''
  }
  const long = formatTimerLong(getTimerUnits(milestone, options.largestUnit), options.locale)
  return formatTimerLabel(template, long)
}

/** `--timer-progress`: elapsed over `duration`, 0 to 1; `null` without `duration`. */
export function getTimerProgress(
  shown: number,
  options: { mode: TimerMode; duration: number | undefined; target: boolean },
) {
  const { duration } = options
  if (options.target || duration === undefined || !(duration > 0)) {
    return null
  }
  const elapsed = options.mode === 'countdown' ? duration - shown : shown
  return Math.min(1, Math.max(0, elapsed / duration))
}

/**
 * A Trigger's name from `labels`: `toggle` by the action it will perform, `add` with the amount's
 * long form.
 */
export function getTimerTriggerName(
  action: TimerAction,
  options: {
    status: TimerStatus
    target: boolean
    amount: number
    largestUnit: TimerLargestUnit
    locale: Intl.LocalesArgument | undefined
    labels: TimerLabels
  },
) {
  const { labels } = options
  if (action === 'toggle') {
    return labels[getTimerToggleAction(options.status, options.target) ?? 'pause']
  }
  if (action === 'add') {
    const amount = Number.isFinite(options.amount) ? Math.abs(options.amount) : 0
    const long = formatTimerLong(getTimerUnits(amount, options.largestUnit), options.locale)
    return formatTimerLabel(labels.add, long)
  }
  return labels[action]
}

/** Whether the Trigger has a name of its own: `aria-label`, `aria-labelledby`, or text. */
export function isTimerTriggerNamed(options: {
  label: string | undefined
  labelledBy: string | undefined
  text: string
}) {
  return options.label != null || options.labelledBy != null || options.text.trim() !== ''
}

const STATUS_ATTRIBUTES: Record<TimerStatus, Record<string, string>> = {
  idle: { 'data-idle': '' },
  running: { 'data-running': '' },
  paused: { 'data-paused': '' },
  completed: { 'data-completed': '' },
}

/**
 * `status` as one of `data-idle`, `data-running`, `data-paused`, `data-completed`; `mode` as
 * none; `overtime`, `disabled`, `pending`, `unit` and `action` the default way.
 */
export const timerStateAttributesMapping: StateAttributesMapping<
  TimerState & { unit?: TimerUnit; action?: TimerAction }
> = {
  status: (status) => STATUS_ATTRIBUTES[status],
  mode: () => null,
}
