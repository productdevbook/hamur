import type { ChangeEventDetails, REASONS } from './events'
import { mergeTagListLabels } from './tag-list'
import { TIMER_MAX_DELAY, formatTimerLabel, formatTimerLong, getTimerUnits } from './timer'

/**
 * The pure decisions of Reasoning Disclosure: when a run opens and closes the block and when the
 * reader has chosen, the time of a run and its text, the message at its end and the development
 * warnings. Nothing here reads the DOM or a clock: the times are arguments.
 */

/** Where the work the block shows stands. */
export type ReasoningDisclosureRunStatus = 'running' | 'done' | 'error'

export const REASONING_DISCLOSURE_STATUSES = ['running', 'done', 'error'] as const

export interface ReasoningDisclosureLabels {
  /** Announced when a run is done; `{time}` is how long it took. */
  done: string
  /** Announced when a run failed; `{time}` is how long it took. */
  error: string
  /** Announced when a run is done and its time is not known. */
  doneUntimed: string
  /** Announced when a run failed and its time is not known. */
  errorUntimed: string
}

export const DEFAULT_REASONING_DISCLOSURE_LABELS: ReasoningDisclosureLabels = {
  done: 'Finished after {time}',
  error: 'Failed after {time}',
  doneUntimed: 'Finished',
  errorUntimed: 'Failed',
}

export const REASONING_DISCLOSURE_DEFAULTS = {
  status: 'done' as ReasoningDisclosureRunStatus,
  openWhileRunning: true,
  closeWhenDone: true,
  closeDelay: 1000,
}

export const REASONING_DISCLOSURE_PANEL_HEIGHT_VAR = '--reasoning-disclosure-panel-height'
export const REASONING_DISCLOSURE_PANEL_WIDTH_VAR = '--reasoning-disclosure-panel-width'

export type ReasoningDisclosureOpenChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.none
  | typeof REASONS.runStart
  | typeof REASONS.runEnd

export type ReasoningDisclosureOpenChangeEventDetails =
  ChangeEventDetails<ReasoningDisclosureOpenChangeReason>

export interface ReasoningDisclosureDurationChangeEventDetails {
  reason: typeof REASONS.runEnd
  event: Event
}

// -----------------------------------------------------------------------------------------------
// The policy

export interface ReasoningDisclosurePolicy {
  readonly status: ReasoningDisclosureRunStatus
  /** Whether a run opened the block, which is still open: only then a run closes it. */
  readonly opened: boolean
  /** Whether the reader has chosen, by a press, a reveal or by using the content. It stays. */
  readonly chosen: boolean
  /** Whether the block closes once the delay has passed. */
  readonly closing: boolean
}

export type ReasoningDisclosureEvent =
  | {
      type: 'status'
      status: ReasoningDisclosureRunStatus
      open: boolean
      openWhileRunning: boolean
      closeWhenDone: boolean
    }
  /** The block opened or closed, whoever asked for it. */
  | { type: 'open-change'; open: boolean }
  /** The app canceled the opening a run asked for. */
  | { type: 'open-canceled' }
  | { type: 'choice' }
  /** The delay has passed. */
  | { type: 'close-due'; open: boolean; closeWhenDone: boolean }

export interface ReasoningDisclosureStep {
  readonly policy: ReasoningDisclosurePolicy
  /** What to ask the app for: `true` to open, `false` to close, `null` for nothing. */
  readonly request: boolean | null
}

/**
 * The policy before the first status is read: `done`, so a block that mounts running starts a run
 * and one that mounts finished does nothing. `opened` when it was rendered open for that run.
 */
export function createReasoningDisclosurePolicy(opened: boolean): ReasoningDisclosurePolicy {
  return { status: 'done', opened, chosen: false, closing: false }
}

function changeStatus(
  policy: ReasoningDisclosurePolicy,
  event: Extract<ReasoningDisclosureEvent, { type: 'status' }>,
): ReasoningDisclosureStep {
  const { status, open } = event
  if (status === policy.status) return { policy, request: null }
  if (status === 'running') {
    const opens = event.openWhileRunning && !policy.chosen && !open
    return {
      policy: { ...policy, status, closing: false, opened: policy.opened || opens },
      request: opens ? true : null,
    }
  }
  // An opening the app did not follow is not undone later.
  const opened = policy.opened && open
  const closing =
    policy.status === 'running' &&
    status === 'done' &&
    opened &&
    !policy.chosen &&
    event.closeWhenDone
  return { policy: { ...policy, status, opened, closing }, request: null }
}

/** One step of the policy: a run undoes only what it did, and never after the reader has chosen. */
export function reduceReasoningDisclosure(
  policy: ReasoningDisclosurePolicy,
  event: ReasoningDisclosureEvent,
): ReasoningDisclosureStep {
  switch (event.type) {
    case 'status':
      return changeStatus(policy, event)
    case 'open-change':
      return {
        policy: event.open ? policy : { ...policy, opened: false, closing: false },
        request: null,
      }
    case 'open-canceled':
      return { policy: { ...policy, opened: false }, request: null }
    case 'choice':
      return { policy: { ...policy, chosen: true, closing: false }, request: null }
    default: {
      const closes = policy.closing && event.open && event.closeWhenDone
      return { policy: { ...policy, closing: false }, request: closes ? false : null }
    }
  }
}

/** The delay before the block closes, in ms; `null` when it is too long to ever pass. */
export function getReasoningDisclosureCloseDelay(closeDelay: number) {
  if (Number.isNaN(closeDelay)) return REASONING_DISCLOSURE_DEFAULTS.closeDelay
  return closeDelay > TIMER_MAX_DELAY ? null : Math.max(0, closeDelay)
}

// -----------------------------------------------------------------------------------------------
// The time

export interface ReasoningDisclosureClock {
  /** The `startedAt` the origin was read from. */
  readonly startedAt: number | undefined
  /** When the run started, on the monotonic clock. */
  readonly origin: number
}

/**
 * A run's clock, from `now` (monotonic) or, with `startedAt`, from that epoch time as `epoch` (the
 * wall clock now) says; a start in the future is now.
 */
export function startReasoningDisclosureClock(input: {
  now: number
  epoch: number
  startedAt: number | undefined
}): ReasoningDisclosureClock {
  const { now, epoch, startedAt } = input
  const run = startedAt !== undefined && Number.isFinite(startedAt) ? epoch - startedAt : 0
  return { startedAt, origin: now - Math.max(0, run) }
}

/** How long the run has lasted, in whole ms, at least 1: a run that was seen took some time. */
export function getReasoningDisclosureElapsed(clock: ReasoningDisclosureClock, now: number) {
  return Math.max(1, Math.round(now - clock.origin))
}

/** The ms until the shown time changes: just past the next whole second. */
export function getReasoningDisclosureTickDelay(elapsed: number) {
  return Math.ceil(elapsed / 1000) * 1000 + 1 - elapsed
}

const isDuration = (duration: number | undefined): duration is number =>
  duration !== undefined && Number.isFinite(duration) && duration >= 0

/** The time to show: the app's `duration`, else the measured one, else none. */
export function getReasoningDisclosureTime(
  duration: number | undefined,
  measured: number | undefined,
) {
  return isDuration(duration) ? duration : measured
}

/** The time in the locale's words, in whole seconds rounded up; `''` when it is not known. */
export function getReasoningDisclosureTimeText(
  time: number | undefined,
  locale: Intl.LocalesArgument | undefined,
) {
  if (time === undefined) return ''
  return formatTimerLong(getTimerUnits(Math.ceil(time / 1000) * 1000, 'hours'), locale)
}

// -----------------------------------------------------------------------------------------------
// The texts

export function getReasoningDisclosureLabels(
  labels: Partial<ReasoningDisclosureLabels> | undefined,
): ReasoningDisclosureLabels {
  return mergeTagListLabels(DEFAULT_REASONING_DISCLOSURE_LABELS, labels)
}

/** What is announced when a run ends; `''` announces nothing. */
export function getReasoningDisclosureMessage(input: {
  status: Exclude<ReasoningDisclosureRunStatus, 'running'>
  time: number | undefined
  labels: Partial<ReasoningDisclosureLabels> | undefined
  locale: Intl.LocalesArgument | undefined
}) {
  const { status, time, locale } = input
  const labels = getReasoningDisclosureLabels(input.labels)
  if (time === undefined) return status === 'error' ? labels.errorUntimed : labels.doneUntimed
  return formatTimerLabel(labels[status], getReasoningDisclosureTimeText(time, locale))
}

/** How far a `startedAt` may be ahead of this clock: a server's clock differs a little. */
const CLOCK_TOLERANCE = 5000

export const REASONING_DISCLOSURE_STARTED_AT_WARNING =
  'ReasoningDisclosure: `startedAt` is in the future, so the time is measured from now instead. ' +
  'Pass the start of the run in milliseconds since the epoch, as `Date.now()` gives it.'

export const REASONING_DISCLOSURE_DURATION_WARNING =
  'ReasoningDisclosure: `duration` is not a time, so it is ignored. ' +
  'Pass the length of the run in milliseconds, `0` or more, or leave it out when it is not known.'

export const REASONING_DISCLOSURE_KEEP_MOUNTED_WARNING =
  'ReasoningDisclosure: the `keepMounted={false}` prop on `ReasoningDisclosure.Panel` is ignored when ' +
  '`hiddenUntilFound` is enabled, since the panel must remain mounted while closed. ' +
  'Leave one of them out.'

export function getReasoningDisclosureWarnings(facts: {
  startedAt: number | undefined
  duration: number | undefined
  epoch: number
}): string[] {
  const { startedAt, duration, epoch } = facts
  const warnings: string[] = []
  if (startedAt !== undefined && startedAt > epoch + CLOCK_TOLERANCE) {
    warnings.push(REASONING_DISCLOSURE_STARTED_AT_WARNING)
  }
  if (duration !== undefined && !isDuration(duration)) {
    warnings.push(REASONING_DISCLOSURE_DURATION_WARNING)
  }
  return warnings
}
