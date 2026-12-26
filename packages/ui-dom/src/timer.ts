import {
  DEFAULT_TIMER_VALUE,
  REASONS,
  TIMER_MAX_DELAY,
  TIMER_UNITS,
  applyTimerAction,
  createChangeEventDetails,
  createGenericEventDetails,
  formatTimerDigital,
  formatTimerSegment,
  formatTimerUnitLabel,
  getCrossedTimerMilestone,
  getTimerCompletionDelay,
  getTimerFractionDigits,
  getTimerMilestoneAnnouncement,
  getTimerNextChangeDelay,
  getTimerOverdue,
  getTimerLabels,
  getTimerProgress,
  getTimerRawMs,
  getTimerSeparator,
  getTimerShownMs,
  getTimerShownUnits,
  getTimerSmallestUnit,
  getTimerSpokenText,
  getTimerStatus,
  getTimerToggleAction,
  getTimerTriggerName,
  getTimerUnits,
  guardTimerMs,
  isTimerActionAvailable,
  isTimerEnded,
  isTimerTriggerNamed,
  isValidTimerInterval,
  normalizeTimerInterval,
  parseTimerTarget,
  toTimerDurationString,
} from '@hamur/ui-core'
import type {
  Props,
  TimerAction,
  TimerClockOptions,
  TimerCompleteEventDetails,
  TimerLabels,
  TimerLargestUnit,
  TimerMode,
  TimerRootActions,
  TimerStatus,
  TimerTarget,
  TimerTime,
  TimerUnit,
  TimerUnitDisplay,
  TimerValue,
  TimerValueChangeEventDetails,
  TimerValueChangeReason,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { LiveStatus } from './live-status'
import { Frame, Timeout } from './popups/timeout'

export interface TimerControllerParams {
  mode: TimerMode
  duration: number | undefined
  target: TimerTarget | undefined
  value: TimerValue
  autoStart: boolean
  interval: number
  largestUnit: TimerLargestUnit
  overtime: boolean
  announce: readonly number[]
  locale: Intl.LocalesArgument | undefined
  labels: TimerLabels
  now: () => number
  disabled: boolean
  /** Reports the new value (`onValueChange`) and, unless canceled, stores it. */
  setValue(value: TimerValue, eventDetails: TimerValueChangeEventDetails): void
  onTick?: ((time: TimerTime) => void) | undefined
  onComplete?: ((eventDetails: TimerCompleteEventDetails) => void) | undefined
}

export interface TimerSnapshot {
  /** A new version only when the shown time or the status changes. */
  version: number
  time: TimerTime
  /** The units the digital text shows, largest first. */
  units: readonly TimerUnit[]
  /** The digital text: "4:59". */
  formatted: string
  /** The long form the Value's hidden span says: "4 minutes, 59 seconds". */
  spoken: string
  /** The Value's `datetime`; `undefined` while pending. */
  datetime: string | undefined
  /** Each Segment's text by unit. */
  segments: Readonly<Record<TimerUnit, string>>
  status: TimerStatus
  /** Past the end with `overtime` on. */
  overtime: boolean
  /** `--timer-progress`; `null` without `duration`. */
  progress: number | null
  /** A `target` countdown before mount: no time is drawn. */
  pending: boolean
  mode: TimerMode
  target: boolean
}

interface Computed {
  snapshot: Omit<TimerSnapshot, 'version'>
  options: TimerClockOptions
  interval: number
  running: boolean
  ended: boolean
  /** The raw time on the clock, unguarded. */
  clock: number
  /** The raw time the display uses, guarded. */
  guarded: number
}

type UpdateKind = 'change' | 'clock' | 'resync' | 'complete'

const FRAME_INTERVAL = 50
const TRIGGER_ADD_AMOUNT = 60000

const EMPTY_SEGMENTS = Object.fromEntries(TIMER_UNITS.map((unit) => [unit, ''])) as Record<
  TimerUnit,
  string
>

/**
 * The clock of `Timer.Root` (decision 59): it reads `now()` through the monotonic guard, keeps
 * one `Timeout` to the next change of the shown time (a `Frame` under 50 ms) while the page is
 * visible, and its own `Timeout` to the end, armed only from mount, actions, value and prop
 * changes and visibility events. It publishes a versioned snapshot, completes once per run, and
 * says milestones and the completion in the status region.
 */
export class TimerController {
  readonly actions: TimerRootActions

  private snapshot: TimerSnapshot | null = null
  private readonly listeners = new Set<() => void>()
  private readonly displayTimeout = new Timeout()
  private readonly completionTimeout = new Timeout()
  private readonly frame = new Frame()
  private readonly nameTimeout = new Timeout()
  private readonly liveStatus = new LiveStatus()
  private mounted = false
  private hidden = false
  private doc: Document | null = null
  private win: Window | null = null
  private autoStarted = false
  private guardRaw: number | null = null
  private lastShown: number | null = null
  private lastTicked: number | null = null
  private lastNow: number | null = null
  private lastTickNow: number | null = null
  private completedToken: string | null = null
  private targetPaused = false
  private targetFrozen: number | null = null
  private targetReference?: number
  private valueKey = ''
  private timingKey = ''
  private formatKey = ''
  private readonly segmentUnits = new Map<TimerUnit, number>()

  constructor(private readonly getParams: () => TimerControllerParams) {
    this.actions = {
      start: () => this.act('start', REASONS.imperativeAction),
      pause: () => this.act('pause', REASONS.imperativeAction),
      resume: () => this.act('resume', REASONS.imperativeAction),
      toggle: () => this.act('toggle', REASONS.imperativeAction),
      reset: () => this.act('reset', REASONS.imperativeAction),
      restart: () => this.act('restart', REASONS.imperativeAction),
      add: (amount: number) =>
        this.act('add', REASONS.imperativeAction, undefined, undefined, amount),
      getTime: () => this.getTime(),
      getValue: () => this.getParams().value,
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /** The current snapshot; before `mount` it is drawn without the clock. */
  getSnapshot = (): TimerSnapshot => {
    if (!this.snapshot) {
      this.recordKeys(this.getParams())
      this.publish(this.compute(this.getParams()).snapshot, false)
    }
    return this.snapshot!
  }

  /** Starts the clock: listens to the page's visibility and reads `now()` from here on. */
  mount(root: Element | null) {
    const params = this.getParams()
    this.listen(root ? ownerDocument(root) : null, root ? ownerWindow(root) : null)
    this.mounted = true
    this.hidden = this.doc?.visibilityState === 'hidden'
    this.guardRaw = null
    this.recordKeys(params)
    this.update('change')
    if (params.autoStart && !this.autoStarted) {
      this.autoStarted = true
      this.act('start', REASONS.imperativeAction)
    }
  }

  /** Call after every render: a changed value or timing prop re-arms both timers. */
  sync() {
    const params = this.getParams()
    const valueKey = getValueKey(params.value)
    const timingKey = getTimingKey(params)
    const formatKey = getFormatKey(params)
    if (
      valueKey === this.valueKey &&
      timingKey === this.timingKey &&
      formatKey === this.formatKey
    ) {
      return
    }
    const timingChanged = timingKey !== this.timingKey
    const changed = valueKey !== this.valueKey || timingChanged
    this.recordKeys(params)
    if (!this.mounted) {
      this.publish(this.compute(params).snapshot)
      return
    }
    if (changed) {
      this.guardRaw = null
    }
    this.update('change')
  }

  /** A Trigger's `click`: applies `action` unless the Root is disabled or it does not apply. */
  press(action: TimerAction, event: Event, trigger: Element | null, amount?: number) {
    if (this.getParams().disabled) {
      return
    }
    this.act(action, REASONS.triggerPress, event, trigger ?? undefined, amount)
  }

  /** Whether `action` applies in the snapshot's status. */
  isActionAvailable(action: TimerAction, snapshot: TimerSnapshot = this.getSnapshot()) {
    return isTimerActionAvailable(action, snapshot.status, snapshot)
  }

  /** A Trigger's name from `labels`, for one without text of its own. */
  getTriggerName(
    action: TimerAction,
    amount: number,
    snapshot: TimerSnapshot = this.getSnapshot(),
  ) {
    const params = this.getParams()
    return getTimerTriggerName(action, {
      status: snapshot.status,
      target: snapshot.target,
      amount,
      largestUnit: params.largestUnit,
      locale: params.locale,
      labels: params.labels,
    })
  }

  /** The current time, read from the clock now; no tick, no event. */
  getTime(): TimerTime {
    if (!this.mounted) {
      return this.getSnapshot().time
    }
    return this.compute(this.getParams(), false).snapshot.time
  }

  /** Registers the status region the Root renders as its last child. */
  setStatusElement(element: HTMLElement | null) {
    this.liveStatus.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.liveStatus.getStatusProps()
  }

  /** A mounted Segment's unit, for the warning on a unit lost above every Segment. */
  registerSegment(unit: TimerUnit) {
    this.segmentUnits.set(unit, (this.segmentUnits.get(unit) ?? 0) + 1)
    this.checkSegments()
    return () => {
      const count = (this.segmentUnits.get(unit) ?? 1) - 1
      if (count > 0) {
        this.segmentUnits.set(unit, count)
      } else {
        this.segmentUnits.delete(unit)
      }
    }
  }

  /** Warns once (development only) when the Value has no name, after a tick. */
  checkName(named: boolean) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (named) {
      this.nameTimeout.clear()
      return
    }
    this.nameTimeout.start(0, () => warn(NAME_WARNING))
  }

  /** Warns once (development only) about props that do not fit together. */
  checkProps(options: { valueGiven: boolean; defaultValueGiven: boolean }) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const params = this.getParams()
    if (params.target !== undefined) {
      if (params.duration !== undefined) {
        warn(TARGET_PROP_WARNING('duration'))
      }
      if (options.valueGiven) {
        warn(TARGET_PROP_WARNING('value'))
      }
      if (options.defaultValueGiven) {
        warn(TARGET_PROP_WARNING('defaultValue'))
      }
    } else if (params.mode === 'countdown' && params.duration === undefined) {
      warn(COUNTDOWN_WARNING)
    }
    if (!isValidTimerInterval(params.interval)) {
      warn(INTERVAL_WARNING)
    }
  }

  /** Clears both timeouts and the frame and stops listening; the controller stays usable. */
  dispose() {
    this.mounted = false
    this.displayTimeout.clear()
    this.completionTimeout.clear()
    this.frame.cancel()
    this.nameTimeout.clear()
    this.listen(null, null)
    this.lastTickNow = null
  }

  private act(
    action: TimerAction,
    reason: TimerValueChangeReason,
    event?: Event,
    trigger?: Element,
    amount?: number,
  ) {
    const params = this.getParams()
    const computed = this.compute(params, false)
    const { status } = computed.snapshot
    const target = computed.options.target !== null
    if (!isTimerActionAvailable(action, status, { mode: computed.options.mode, target })) {
      return
    }
    if (target) {
      const resolved = action === 'toggle' ? getTimerToggleAction(status, true) : action
      if (resolved === 'pause') {
        this.targetPaused = true
        this.targetFrozen = computed.guarded
      } else if (resolved === 'resume') {
        this.targetPaused = false
        this.targetFrozen = null
        this.guardRaw = null
      }
      this.update('change')
      return
    }
    const next = applyTimerAction(params.value, action, params.now(), {
      mode: computed.options.mode,
      target: false,
      status,
      amount,
    })
    if (!next) {
      return
    }
    const resolved = action === 'toggle' ? getTimerToggleAction(status, false) : action
    const details = createChangeEventDetails(reason, event, trigger) as TimerValueChangeEventDetails
    params.setValue(next, details)
    if (!details.isCanceled && (resolved === 'reset' || resolved === 'restart')) {
      this.liveStatus.clear()
    }
  }

  private compute(params: TimerControllerParams, record = true): Computed {
    const target = parseTimerTarget(params.target)
    const interval = normalizeTimerInterval(params.interval)
    const options: TimerClockOptions = {
      mode: target !== null ? 'countdown' : params.mode,
      duration: target !== null ? undefined : params.duration,
      target,
      overtime: params.overtime,
    }
    const pending = !this.mounted && target !== null
    const running = target !== null ? !this.targetPaused : params.value.startedAt !== null
    let clock: number
    let guarded: number
    if (pending) {
      clock = 1
      guarded = 1
    } else if (!this.mounted) {
      clock = getTimerRawMs(options, { elapsed: params.value.elapsed, startedAt: null }, 0)
      guarded = clock
    } else {
      const now = params.now()
      if (record) {
        this.lastNow = now
      }
      if (target !== null && this.targetPaused && this.targetFrozen !== null) {
        clock = this.targetFrozen
      } else {
        clock = getTimerRawMs(options, params.value, now)
      }
      guarded = running ? guardTimerMs(this.guardRaw, clock, options.mode) : clock
      if (record) {
        this.guardRaw = running ? guarded : null
      }
    }
    const ended = !pending && isTimerEnded(guarded, options)
    const shown = pending ? 0 : getTimerShownMs(guarded, { ...options, interval })
    const status = getTimerStatus({
      ended,
      running,
      elapsed: params.value.elapsed,
      target: target !== null,
    })
    const time = getTimerUnits(shown, params.largestUnit)
    const smallest = getTimerSmallestUnit(interval)
    const fractionDigits = getTimerFractionDigits(interval)
    const reference = options.duration ?? this.targetReference ?? 0
    const units = getTimerShownUnits(
      Math.max(reference, Math.abs(shown)),
      smallest,
      params.largestUnit,
    )
    const overtime =
      params.overtime &&
      !pending &&
      (options.mode === 'countdown'
        ? guarded < 0
        : options.duration !== undefined && guarded > options.duration)
    let segments = EMPTY_SEGMENTS
    if (!pending) {
      segments = {} as Record<TimerUnit, string>
      for (const unit of TIMER_UNITS) {
        segments[unit] = formatTimerSegment(time, unit, {
          first: unit === params.largestUnit,
          fractionDigits,
          locale: params.locale,
        })
      }
    }
    return {
      snapshot: {
        time,
        units,
        formatted: pending ? '' : formatTimerDigital(time, units, params.locale, fractionDigits),
        spoken: pending ? '' : getTimerSpokenText(time, params.locale, params.labels),
        datetime: pending ? undefined : toTimerDurationString(shown),
        segments,
        status,
        overtime,
        progress: getTimerProgress(shown, {
          mode: options.mode,
          duration: options.duration,
          target: target !== null,
        }),
        pending,
        mode: options.mode,
        target: target !== null,
      },
      options,
      interval,
      running,
      ended,
      clock,
      guarded,
    }
  }

  private update(kind: UpdateKind) {
    const params = this.getParams()
    const computed = this.compute(params)
    this.publish(computed.snapshot)
    if (!this.mounted) {
      return
    }
    const shown = computed.snapshot.time.total
    if ((kind === 'clock' || kind === 'resync') && !computed.ended) {
      const milestone = getCrossedTimerMilestone(
        this.lastShown,
        shown,
        params.announce,
        computed.options.mode,
      )
      if (milestone !== null) {
        this.liveStatus.announce(
          getTimerMilestoneAnnouncement(milestone, {
            mode: computed.options.mode,
            largestUnit: params.largestUnit,
            locale: params.locale,
            labels: params.labels,
          }),
        )
      }
    }
    this.lastShown = shown
    if (this.lastTicked === null) {
      this.lastTicked = shown
    } else if (!this.hidden && shown !== this.lastTicked) {
      this.lastTicked = shown
      params.onTick?.(computed.snapshot.time)
    }
    this.scheduleDisplay(computed)
    if (kind === 'change' || kind === 'resync') {
      this.armCompletion()
    }
    if (computed.ended && computed.running) {
      this.complete(params, computed)
    }
    this.checkSegments()
  }

  private scheduleDisplay(computed: Computed) {
    this.displayTimeout.clear()
    this.frame.cancel()
    if (!this.mounted || this.hidden || !computed.running) {
      return
    }
    if (computed.ended && !computed.options.overtime) {
      return
    }
    if (computed.interval < FRAME_INTERVAL) {
      this.frame.request(this.tick)
      return
    }
    const countdown = computed.options.mode === 'countdown'
    const lag = Math.max(
      0,
      countdown ? computed.clock - computed.guarded : computed.guarded - computed.clock,
    )
    const ms = computed.guarded
    const delay = lag + getTimerNextChangeDelay(ms, computed.interval, computed.options.mode)
    this.displayTimeout.start(Math.min(delay, TIMER_MAX_DELAY), this.tick)
  }

  private tick = () => {
    const previousNow = this.lastTickNow
    this.update('clock')
    if (
      process.env.NODE_ENV !== 'production' &&
      previousNow !== null &&
      this.lastNow === previousNow
    ) {
      warn(NOW_WARNING)
    }
    this.lastTickNow = this.lastNow
  }

  private armCompletion() {
    this.completionTimeout.clear()
    if (!this.mounted) {
      return
    }
    const params = this.getParams()
    const computed = this.compute(params, false)
    if (!this.isRunning(params, computed) || this.getRunToken(params) === this.completedToken) {
      return
    }
    const clock = this.getClockRaw(params, computed.options)
    const delay = getTimerCompletionDelay(clock, computed.options)
    if (delay === null) {
      return
    }
    if (delay <= 0) {
      this.complete(params, computed)
      return
    }
    this.completionTimeout.start(Math.min(delay, TIMER_MAX_DELAY), () => this.armCompletion())
  }

  private complete(params: TimerControllerParams, computed: Computed) {
    if (!this.isRunning(params, computed)) {
      return
    }
    const token = this.getRunToken(params)
    if (token === this.completedToken) {
      return
    }
    this.completedToken = token
    this.completionTimeout.clear()
    const overdue = getTimerOverdue(this.getClockRaw(params, computed.options), computed.options)
    if (computed.options.target !== null) {
      this.targetPaused = false
      this.targetFrozen = null
      this.guardRaw = null
    } else if (!params.overtime) {
      params.setValue(
        { elapsed: computed.options.duration ?? 0, startedAt: null },
        createChangeEventDetails(REASONS.complete) as TimerValueChangeEventDetails,
      )
    }
    params.onComplete?.(
      createGenericEventDetails(REASONS.complete, undefined, {
        overdue,
      }) as TimerCompleteEventDetails,
    )
    this.liveStatus.announce(params.labels.completed)
    this.update('complete')
  }

  private isRunning(params: TimerControllerParams, computed: Computed) {
    return computed.options.target !== null || params.value.startedAt !== null
  }

  private getClockRaw(params: TimerControllerParams, options: TimerClockOptions) {
    return getTimerRawMs(options, params.value, params.now())
  }

  private getRunToken(params: TimerControllerParams) {
    const target = parseTimerTarget(params.target)
    if (target !== null) {
      return `target:${target}`
    }
    return `${params.value.elapsed}|${params.value.startedAt}`
  }

  private publish(next: Omit<TimerSnapshot, 'version'>, notify = true) {
    const previous = this.snapshot
    if (previous && isSameSnapshot(previous, next)) {
      return
    }
    this.snapshot = { ...next, version: (previous?.version ?? -1) + 1 }
    if (notify) {
      this.listeners.forEach((listener) => listener())
    }
  }

  private recordKeys(params: TimerControllerParams) {
    this.valueKey = getValueKey(params.value)
    const timing = getTimingKey(params)
    if (timing !== this.timingKey) {
      this.targetPaused = false
      this.targetFrozen = null
      this.timingKey = timing
      this.targetReference = undefined
    }
    if (this.mounted && this.targetReference === undefined) {
      const target = parseTimerTarget(params.target)
      this.targetReference = target === null ? 0 : Math.max(0, target - params.now())
    }
    this.formatKey = getFormatKey(params)
  }

  private checkSegments() {
    if (process.env.NODE_ENV === 'production' || this.segmentUnits.size === 0 || !this.snapshot) {
      return
    }
    let top = TIMER_UNITS.length
    for (const unit of this.segmentUnits.keys()) {
      top = Math.min(top, TIMER_UNITS.indexOf(unit))
    }
    const { time } = this.snapshot
    for (let index = 0; index < top; index += 1) {
      if (time[TIMER_UNITS[index]] !== 0) {
        warn(SEGMENT_WARNING(TIMER_UNITS[index]))
        return
      }
    }
  }

  private listen(doc: Document | null, win: Window | null) {
    if (this.doc !== doc) {
      this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange)
      doc?.addEventListener('visibilitychange', this.handleVisibilityChange)
      this.doc = doc
    }
    if (this.win !== win) {
      this.win?.removeEventListener('pageshow', this.handleShow)
      this.win?.removeEventListener('focus', this.handleShow)
      win?.addEventListener('pageshow', this.handleShow)
      win?.addEventListener('focus', this.handleShow)
      this.win = win
    }
  }

  private handleVisibilityChange = () => {
    if (this.doc?.visibilityState === 'hidden') {
      this.hidden = true
      this.displayTimeout.clear()
      this.frame.cancel()
      return
    }
    this.handleShow()
  }

  private handleShow = () => {
    if (!this.mounted || this.doc?.visibilityState === 'hidden') {
      return
    }
    this.hidden = false
    this.update('resync')
  }
}

export function warnTimerPartOutsideRoot(part: string) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    `<Timer.${part}> must be placed within <Timer.Root>. ` +
      'It shows the time and acts on the run of its Root, so outside one it does nothing.',
  )
}

function getValueKey(value: TimerValue) {
  return `${value.elapsed}|${value.startedAt}`
}

function getTimingKey(params: TimerControllerParams) {
  return [params.mode, params.duration, parseTimerTarget(params.target), params.overtime].join('|')
}

function getFormatKey(params: TimerControllerParams) {
  const { locale } = params
  return JSON.stringify([
    params.interval,
    params.largestUnit,
    Array.isArray(locale) ? locale.map(String) : String(locale ?? ''),
    params.labels,
  ])
}

function isSameSnapshot(a: TimerSnapshot, b: Omit<TimerSnapshot, 'version'>) {
  return (
    a.time.total === b.time.total &&
    a.formatted === b.formatted &&
    a.spoken === b.spoken &&
    a.datetime === b.datetime &&
    a.status === b.status &&
    a.overtime === b.overtime &&
    a.progress === b.progress &&
    a.pending === b.pending &&
    a.mode === b.mode &&
    a.target === b.target &&
    a.units.join() === b.units.join() &&
    TIMER_UNITS.every((unit) => a.segments[unit] === b.segments[unit])
  )
}

const NAME_WARNING =
  'Timer: the Value has no accessible name, so screen readers read the time without saying what ' +
  'it measures. Render a Timer.Label, or pass `aria-label` or `aria-labelledby` to Timer.Value.'

const TARGET_PROP_WARNING = (prop: string) =>
  `Timer: \`${prop}\` is ignored with \`target\`, which counts down to an instant on the wall ` +
  `clock. Remove \`${prop}\`, or remove \`target\` to count down a duration.`

const COUNTDOWN_WARNING =
  'Timer: a countdown has neither `duration` nor `target`, so it has nothing to count down and ' +
  'shows zero. Pass `duration` (ms) or `target` (an instant), or set `mode="stopwatch"`.'

const INTERVAL_WARNING =
  'Timer: `interval` must be a positive finite number of milliseconds, so 1000 is used instead. ' +
  'Pass a value such as 1000 (seconds), 100 (tenths) or 60000 (whole minutes).'

const NOW_WARNING =
  'Timer: `now()` returned the same time on two ticks, so the timer cannot advance. Pass a ' +
  'function that reads a clock, such as `() => Date.now() + offset`.'

const SEGMENT_WARNING = (unit: TimerUnit) =>
  `Timer: the time has ${unit} but no Timer.Segment shows ${unit} or a larger unit, so they are ` +
  'not drawn. Add a Segment for that unit, or set `largestUnit` to the largest unit you render.'
const NO_ANNOUNCE: readonly number[] = []

const timerOptions = /* @__PURE__ */ defineOptions({
  mode: /* @__PURE__ */ opt.enum(['countdown', 'stopwatch'] as const, {
    default: 'countdown',
    doc: 'Whether the timer shows the time left or the time elapsed.',
  }),
  duration: /* @__PURE__ */ opt.number({
    doc: "A countdown's length, or a stopwatch's limit, in milliseconds.",
  }),
  target: /* @__PURE__ */ opt.value<TimerTarget>({
    doc: 'An instant to count down to on the wall clock; runs from mount.',
  }),
  value: /* @__PURE__ */ opt.value<TimerValue, TimerValueChangeReason>({
    controlled: true,
    default: DEFAULT_TIMER_VALUE,
    reasons: [REASONS.triggerPress, REASONS.imperativeAction, REASONS.complete],
    doc: 'The run: the milliseconds run before `startedAt`, and the wall-clock start of the current\nrun (`null` when not running). To render an uncontrolled timer, use `defaultValue` instead.',
  }),
  autoStart: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the timer starts once after mount.',
  }),
  interval: /* @__PURE__ */ opt.number({
    default: 1000,
    doc: 'The step of the shown time, in milliseconds.',
  }),
  largestUnit: /* @__PURE__ */ opt.enum(['weeks', 'days', 'hours', 'minutes', 'seconds'] as const, {
    default: 'days',
    doc: "The largest unit the time is balanced into: `'hours'` shows 50:00:00 for two days and two\nhours.",
  }),
  overtime: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the time keeps counting past its end.',
  }),
  announce: /* @__PURE__ */ opt.value<readonly number[]>({
    default: NO_ANNOUNCE,
    doc: 'Shown times, in milliseconds, at which the status region says the time.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: "The locale of the digits, the separators and the unit words. Defaults to the user's runtime\nlocale.",
  }),
  labels: /* @__PURE__ */ opt.value<Partial<TimerLabels>>({
    doc: "The texts, in English by default: the Triggers' names and the announcements.",
  }),
  now: /* @__PURE__ */ opt.callback<() => number>({
    doc: 'The clock, read on every tick and action.',
  }),
  onTick: /* @__PURE__ */ opt.callback<(time: TimerTime) => void>({
    doc: 'Event handler called on each change of the shown time while the page is visible.',
  }),
  onComplete: /* @__PURE__ */ opt.callback<(eventDetails: TimerCompleteEventDetails) => void>({
    doc: 'Event handler called once per run when the time reaches its end.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: TimerRootActions | null }>({
    doc: 'A ref to imperative actions: `start()`, `pause()`, `resume()`, `toggle()`, `reset()`,\n`restart()`, `add(ms)`, `getTime()` and `getValue()`.',
  }),
  /** The instance of parts rendered outside a Root: no time, no state, and they warn. */
  outside: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type TimerFlags = ResolvedOptions<typeof timerOptions> & {
  readonly defaultValue?: TimerValue | undefined
}

export interface TimerView {
  readonly value: TimerValue
  /** The controller's snapshot once the Root is bound; `null` before (`getTimerSnapshot`). */
  readonly snapshot: TimerSnapshot | null
  /** The mounted Labels, which name the Value. */
  readonly labels: number
  /** Set by the `client` stage: the runtime locale applies from here on. */
  readonly hydrated: boolean
}

const labelsCache = new WeakMap<object, TimerLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getTimerLabels(undefined)

/** The texts, the defaults merged in once per `labels` object. */
export function getTimerOptionLabels(labels: Partial<TimerLabels> | undefined) {
  if (!labels) return DEFAULT_LABELS
  let merged = labelsCache.get(labels)
  if (!merged) labelsCache.set(labels, (merged = getTimerLabels(labels)))
  return merged
}

/** The locale the parts format with: `en-US` until hydration, as the server renders. */
export const getTimerLocale = (state: TimerView, options: TimerFlags) =>
  options.locale ?? (state.hydrated ? undefined : 'en-US')

const NOOP = () => {}
const clock = () => Date.now()

function paramsOf(
  state: TimerView,
  options: TimerFlags,
  setValue: TimerControllerParams['setValue'] = NOOP,
): TimerControllerParams {
  return {
    mode: options.mode,
    duration: options.duration,
    target: options.target,
    value: state.value,
    autoStart: options.autoStart,
    interval: options.interval,
    largestUnit: options.largestUnit,
    overtime: options.overtime,
    announce: options.announce,
    locale: getTimerLocale(state, options),
    labels: getTimerOptionLabels(options.labels),
    now: options.now ?? clock,
    disabled: options.disabled,
    setValue,
    onTick: options.onTick,
    onComplete: options.onComplete,
  }
}

const unmounted = new Map<string, TimerSnapshot>()

/**
 * The snapshot the parts render: the controller's once the Root is bound, else the one drawn
 * without the clock (the server's and the hydration's), the same for the same options.
 */
export function getTimerSnapshot(state: TimerView, options: TimerFlags): TimerSnapshot {
  if (state.snapshot) return state.snapshot
  const params = paramsOf(state, options)
  const key = `${getValueKey(params.value)}#${getTimingKey(params)}#${getFormatKey(params)}`
  let snapshot = unmounted.get(key)
  if (!snapshot) {
    snapshot = new TimerController(() => params).getSnapshot()
    if (unmounted.size > 64) unmounted.clear()
    unmounted.set(key, snapshot)
  }
  return snapshot
}

export interface TimerApi {
  readonly controller: TimerController
  /** The Root's element: the clock starts, `actionsRef` is set; returns the stop. */
  attachRoot(element: Element): () => void
  /** After every commit of the Root, as the controller's `sync`, with the development checks. */
  sync(): void
  /** Counts a mounted Label; returns its removal. */
  countLabel(): () => void
}

const controllers = new WeakMap<object, TimerController>()

function controllerOf(context: Context<any, any>) {
  let controller = controllers.get(context.instance)
  if (!controller) {
    const instance = context.instance as AnyInstance
    controller = new TimerController(() =>
      paramsOf(
        instance.state as unknown as TimerView,
        instance.options as TimerFlags,
        (next, details) => {
          ;(instance.api as unknown as { change: TimerChange }).change(next, details)
        },
      ),
    )
    controllers.set(context.instance, controller)
  }
  return controller
}

type TimerChange = (value: TimerValue, details: TimerValueChangeEventDetails) => void

function createApi(context: Context<any, any>): TimerApi & { change: TimerChange } {
  const controller = controllerOf(context)
  const options = () => context.options as TimerFlags
  context.own(() => controller.dispose())
  return {
    controller,
    change(next, details) {
      context.change(
        'value' as never,
        next as never,
        {
          reason: details.reason,
          event: details.event,
          shared: details as never,
        } as never,
      )
    },
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element)
      context.set('snapshot', controller.getSnapshot())
      let actionsRef = options().actionsRef
      if (actionsRef) actionsRef.current = controller.actions
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options.actionsRef as TimerFlags['actionsRef']
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = controller.actions
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        if (actionsRef) actionsRef.current = null
      }
    },
    sync() {
      controller.sync()
      controller.checkProps({
        valueGiven: options().value !== undefined,
        defaultValueGiven: options().defaultValue !== undefined,
      })
    },
    countLabel() {
      context.set('labels', context.state.labels + 1)
      return () => context.set('labels', context.state.labels - 1)
    },
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const snap = getTimerSnapshot

const stateAttrs = {
  'data-idle': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).status === 'idle'),
  'data-running': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).status === 'running'),
  'data-paused': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).status === 'paused'),
  'data-completed': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).status === 'completed'),
  'data-overtime': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).overtime),
  'data-disabled': (_: TimerView, options: TimerFlags) =>
    flag(!options.outside && options.disabled),
  'data-pending': (state: TimerView, options: TimerFlags) =>
    flag(!options.outside && snap(state, options).pending),
}

/** `Timer.Root.State`; `undefined` outside a Root. */
const rootState = (state: TimerView, options: TimerFlags) => {
  if (options.outside) return undefined as never
  const snapshot = snap(state, options)
  return {
    status: snapshot.status,
    mode: snapshot.mode,
    overtime: snapshot.overtime,
    disabled: options.disabled,
    pending: snapshot.pending,
  } as TimerRootPartState
}

export interface TimerRootPartState {
  status: TimerStatus
  mode: TimerMode
  overtime: boolean
  disabled: boolean
  pending: boolean
}

/** Warns once the part is bound outside a Root. */
const outsideCheck = (part: string) => (_: Element, context: { options: TimerFlags }) => {
  if (context.options.outside) warnTimerPartOutsideRoot(part)
}

interface TriggerProps {
  action: TimerAction
  amount: number
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

const isTriggerDisabled = (state: TimerView, options: TimerFlags, props: TriggerProps) => {
  if (options.outside || options.disabled) return true
  const snapshot = snap(state, options)
  return !isTimerActionAvailable(props.action, snapshot.status, snapshot)
}

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/**
 * Timer as a primitive (01 · The primitive, decision 59): a root holding the run (`value`) whose
 * clock is `TimerController`, one per instance, started when the Root is bound; a Label naming
 * the Value; a Value (`role="timer"`) with its hidden long form (`valueSpoken`) and its drawn
 * text (`valueDrawn`), where the Segments, SegmentLabels and Separators go; Triggers
 * (`pressable`) acting on the run; and the `status` region the renderer renders as the Root's
 * last child. Every part writes the status attributes. Before the Root is bound the parts show
 * the snapshot drawn without the clock, so the server and the hydration agree.
 */
export const timerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'timer',
  options: timerOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isTriggerDisabled,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: () => ({
    snapshot: null as TimerSnapshot | null,
    labels: 0,
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context) => createApi(context as never) as TimerApi,
  slots: (slot) => ({
    root: slot({
      attrs: {
        ...stateAttrs,
        style: (state, options) => {
          const { progress } = snap(state, options as TimerFlags)
          return progress === null ? undefined : `--timer-progress:${progress}`
        },
      },
      bind: (el, part) => part.api.attachRoot(el),
      state: rootState,
    }),
    label: slot({
      attrs: stateAttrs,
      bind: (el, part) => {
        outsideCheck('Label')(el, part)
        return part.options.outside ? undefined : part.api.countLabel()
      },
      state: rootState,
    }),
    value: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_, options) => (options.outside ? undefined : 'timer'),
        datetime: (state, options) =>
          options.outside ? undefined : snap(state, options as TimerFlags).datetime,
        'aria-live': (_, options) => (options.outside ? undefined : 'off'),
        'aria-atomic': (_, options) => (options.outside ? undefined : 'true'),
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': /* @__PURE__ */ ref(
          'label',
          undefined,
          (state, options, props: { 'aria-labelledby'?: string }) =>
            !options.outside && props['aria-labelledby'] === undefined && state.labels > 0,
          (_, __, props: { 'aria-labelledby'?: string }) => props['aria-labelledby'],
        ),
        ...stateAttrs,
      },
      bind: (el, part) => {
        outsideCheck('Value')(el, part)
        if (part.options.outside) return undefined
        const check = () => {
          const props = part.props as { 'aria-label'?: string; 'aria-labelledby'?: string }
          part.api.controller.checkName(
            Boolean(props['aria-labelledby'] ?? props['aria-label']) ||
              (part.state as TimerView).labels > 0,
          )
        }
        const stop = part.watchProps?.(check)
        check()
        return stop
      },
      state: rootState,
    }),
    valueSpoken: slot({
      attrs: { style: statusStyle },
    }),
    valueDrawn: slot({ attrs: { 'aria-hidden': 'true' } }),
    segment: slot({
      props: {
        unit: /* @__PURE__ */ opt.value<TimerUnit>({
          required: true,
          doc: 'The unit the segment shows.',
        }),
      },
      attrs: {
        ...stateAttrs,
        'data-unit': (_, options, props) => (options.outside ? undefined : props.unit),
      },
      bind: (el, part) => {
        outsideCheck('Segment')(el, part)
        if (part.options.outside) return undefined
        let unit = (part.props as { unit: TimerUnit }).unit
        let release = part.api.controller.registerSegment(unit)
        const stop = part.watchProps?.(() => {
          const next = (part.props as { unit: TimerUnit }).unit
          if (next === unit) return
          release()
          unit = next
          release = part.api.controller.registerSegment(unit)
        })
        return () => {
          stop?.()
          release()
        }
      },
      state: (state, options, props) =>
        options.outside ? (undefined as never) : { ...rootState(state, options), unit: props.unit },
    }),
    segmentLabel: slot({
      props: {
        unit: /* @__PURE__ */ opt.value<TimerUnit>({
          required: true,
          doc: 'The unit the label names.',
        }),
        unitDisplay: /* @__PURE__ */ opt.enum(['long', 'short', 'narrow'] as const, {
          default: 'long',
          doc: 'The length of the word: "minutes", "min" or "m".',
        }),
      },
      attrs: {
        ...stateAttrs,
        'data-unit': (_, options, props) => (options.outside ? undefined : props.unit),
      },
      bind: outsideCheck('SegmentLabel'),
      state: (state, options, props) =>
        options.outside ? (undefined as never) : { ...rootState(state, options), unit: props.unit },
    }),
    separator: slot({
      attrs: stateAttrs,
      bind: outsideCheck('Separator'),
      state: rootState,
    }),
    trigger: slot({
      props: {
        action: /* @__PURE__ */ opt.value<TimerAction>({
          required: true,
          doc: 'What the button does: `toggle` starts, pauses, resumes or restarts by status.',
        }),
        amount: /* @__PURE__ */ opt.number({
          default: TRIGGER_ADD_AMOUNT,
          doc: 'The milliseconds an `add` button adds. A negative amount changes nothing.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable when disabled.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        /** The text of the children outside `aria-hidden` elements, which names the Trigger. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) => {
          if (props['aria-label'] !== undefined || options.outside) return props['aria-label']
          const named = isTimerTriggerNamed({
            label: props['aria-label'],
            labelledBy: props['aria-labelledby'],
            text: props.text ?? '',
          })
          if (named) return undefined
          const snapshot = snap(state, options as TimerFlags)
          return getTimerTriggerName(props.action, {
            status: snapshot.status,
            target: snapshot.target,
            amount: props.amount,
            largestUnit: options.largestUnit,
            locale: getTimerLocale(state, options as TimerFlags),
            labels: getTimerOptionLabels(options.labels),
          })
        },
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        // Enabled, a focusable Trigger writes no `aria-disabled` (not `"false"`).
        'aria-disabled': (state, options, props) =>
          isTriggerDisabled(state, options as TimerFlags, props as TriggerProps) &&
          (props.focusableWhenDisabled || !props.nativeButton)
            ? 'true'
            : undefined,
        ...stateAttrs,
        'data-disabled': (state, options, props) =>
          flag(!options.outside && isTriggerDisabled(state, options as TimerFlags, props)),
        'data-action': (_, options, props) => (options.outside ? undefined : props.action),
      },
      press: ({ el, api, options, props }, event) => {
        if (options.outside) return
        api.controller.press(props.action, event, el, props.amount ?? TRIGGER_ADD_AMOUNT)
      },
      bind: outsideCheck('Trigger'),
      state: (state, options, props) =>
        options.outside
          ? (undefined as never)
          : {
              ...rootState(state, options),
              disabled: isTriggerDisabled(state, options, props),
              action: props.action,
            },
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: statusStyle,
      },
      bind: (el, part) => {
        part.api.controller.setStatusElement(el as HTMLElement)
        return () => part.api.controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const timerTags = {
  root: 'div',
  label: 'span',
  value: 'time',
  valueSpoken: 'span',
  valueDrawn: 'span',
  segment: 'span',
  segmentLabel: 'span',
  separator: 'span',
  trigger: 'button',
  status: 'div',
} as const

/** The Value's two texts: the hidden long form and the drawn text. */
export function getTimerValueText(state: TimerView, options: TimerFlags) {
  const snapshot = snap(state, options)
  return { spoken: snapshot.spoken, formatted: snapshot.formatted, time: snapshot.time }
}

/** A Segment's text: its unit, balanced and padded. */
export const getTimerSegmentText = (state: TimerView, options: TimerFlags, unit: TimerUnit) =>
  options.outside ? undefined : snap(state, options).segments[unit]

/** A SegmentLabel's word for its unit's value. */
export const getTimerSegmentLabelText = (
  state: TimerView,
  options: TimerFlags,
  unit: TimerUnit,
  unitDisplay: TimerUnitDisplay = 'long',
) =>
  options.outside
    ? undefined
    : formatTimerUnitLabel(
        unit,
        snap(state, options).time[unit],
        unitDisplay,
        getTimerLocale(state, options),
      )

/** A Separator's text: the locale's time separator. */
export const getTimerSeparatorText = (state: TimerView, options: TimerFlags) =>
  options.outside ? undefined : getTimerSeparator(getTimerLocale(state, options))

const STATUS_ATTRIBUTES = {
  'data-idle': 'Present while the timer has not started.',
  'data-running': 'Present while the timer runs.',
  'data-paused': 'Present while the timer is paused.',
  'data-completed': 'Present once the time has reached its end.',
  'data-overtime': 'Present while the time is past its end with `overtime`.',
  'data-disabled': 'Present when the component is disabled.',
  'data-pending': 'Present while a `target` countdown waits for mount to draw its time.',
}

const part = (
  slot: string,
  name: string,
  description: string,
  extra: Record<string, string> = {},
) => ({
  slot,
  export: `Timer${name}`,
  description,
  attributes: { ...STATUS_ATTRIBUTES, ...extra },
})

const UNIT = { type: 'TimerUnit' }

const createTimerDocs = () => ({
  component: 'Timer',
  source: 'packages/ui-dom/src/timer.ts',
  parts: {
    Label: {
      ...part(
        'label',
        'Label',
        'Names the Value: what the time measures.\nRenders a `<span>` element.',
      ),
      accepted: ['id'],
    },
    Root: {
      ...part(
        'root',
        'Root',
        'Groups all parts of the timer: a countdown or a stopwatch with its controls. Renders a `<div>`\nelement, with the status region as its last child.',
      ),
      options: true,
      props: {
        mode: { type: 'TimerMode' },
        target: { type: 'TimerTarget' },
        value: { type: 'TimerValue' },
        defaultValue: {
          type: 'TimerValue',
          default: '{ elapsed: 0, startedAt: null }',
          description: 'The run when the timer is initially rendered.',
        },
        onValueChange: {
          type: '((value: TimerValue, eventDetails: TimerRootValueChangeEventDetails) => void)',
          description:
            'Event handler called when an action or the completion changes the run; never per tick.',
        },
        largestUnit: { type: 'TimerLargestUnit' },
        announce: { type: 'readonly number[]', default: '[]' },
        locale: { type: 'Intl.LocalesArgument' },
        labels: { type: 'Partial<TimerLabels>' },
        now: { type: '(() => number)', default: 'Date.now' },
        onTick: { type: '((time: TimerTime) => void)' },
        onComplete: {
          type: '((eventDetails: { reason: "complete"; event: MouseEvent | Event | PointerEvent | KeyboardEvent; } & { overdue: number; }) => void)',
        },
        actionsRef: { type: 'React.RefObject<TimerRootActions | null>' },
      },
      cssVariables: {
        '--timer-progress': {
          description:
            'The fraction of `duration` elapsed, from 0 to 1. Not set without `duration`.',
          type: 'number',
        },
      },
    },
    Segment: {
      ...part(
        'segment',
        'Segment',
        'One unit of the time, balanced from `largestUnit` and padded to two digits. Place it inside\nthe Value.\nRenders a `<span>` element.',
        { 'data-unit': 'The unit the part shows.' },
      ),
      props: { unit: UNIT },
    },
    SegmentLabel: {
      ...part(
        'segmentLabel',
        'SegmentLabel',
        'The word of a unit for its value in the locale: "minute" or "minutes". Its children replace it.\nRenders a `<span>` element.',
        { 'data-unit': 'The unit the part shows.' },
      ),
      props: { unit: UNIT, unitDisplay: { type: 'TimerUnitDisplay' } },
    },
    Separator: part(
      'separator',
      'Separator',
      'The locale\'s time separator between Segments: ":" in English. Its children replace it.\nRenders a `<span>` element.',
    ),
    Trigger: {
      ...part(
        'trigger',
        'Trigger',
        'A button that acts on the run: `toggle` starts, pauses, resumes or restarts by status, and its\nname follows. While its action does not apply it is `aria-disabled` and keeps focus.\nRenders a `<button>` element.',
        { 'data-action': 'The action the button performs.' },
      ),
      props: { action: { type: 'TimerAction' } },
      accepted: ['aria-label', 'aria-labelledby'],
    },
    Value: {
      ...part(
        'value',
        'Value',
        'The time: a hidden long form for screen readers and the drawn text, or the Segments in its\nchildren. Its name is the Label.\nRenders a `<time>` element.',
      ),
      props: {
        children: {
          type: 'React.ReactNode | ((formatted: string, time: TimerTime) => React.ReactNode)',
          description:
            'Replaces the drawn text, never the spoken one: Segments, or a function of the drawn text and\nthe time.',
        },
      },
      accepted: ['aria-label', 'aria-labelledby'],
    },
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const timerDocs = /* @__PURE__ */ createTimerDocs()

export const timerTree: PartTree = {
  component: 'Timer',
  root: {
    part: 'Root',
    options: true,
    bind: {
      value: { from: 'elapsed', as: 'elapsed', with: { startedAt: null } },
      defaultValue: { from: 'defaultElapsed', as: 'elapsed', with: { startedAt: null } },
    },
    handlers: { onValueChange: true },
    children: [
      { part: 'Label', when: 'label', children: ['Time left'] },
      {
        part: 'Value',
        bind: { 'aria-label': { when: '!label', value: 'Time left' } },
        children: [
          { part: 'Segment', when: 'segments', props: { unit: 'minutes' } },
          { part: 'SegmentLabel', when: 'segments', props: { unit: 'minutes' } },
          { part: 'Separator', when: 'segments' },
          { part: 'Segment', when: 'segments', props: { unit: 'seconds' } },
        ],
      },
      { part: 'Trigger', props: { action: 'toggle' } },
      { part: 'Trigger', props: { action: 'reset' }, children: ['Reset'] },
    ],
  },
}
