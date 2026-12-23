import type { REASONS } from './events'
import type { PresenceTransitionStatus } from './presence'
import { mergeTagListLabels } from './tag-list'
import { TIMER_MAX_DELAY } from './timer'

/**
 * The pure decisions of LoadingOverlay: the defaults, when the region is blocked and given back
 * from `loading`, `delay` and `minDuration`, the texts and the development warnings. Nothing here
 * reads the DOM or the clock.
 */

export const LOADING_OVERLAY_DEFAULTS = {
  loading: false,
  delay: 200,
  minDuration: 500,
}

export interface LoadingOverlayLabels {
  /** Announced when the overlay shows; `''` announces nothing. */
  loading: string
  /** Announced when it goes, after `loading` was announced; `''` announces nothing. */
  loaded: string
}

export const DEFAULT_LOADING_OVERLAY_LABELS: LoadingOverlayLabels = {
  loading: 'Loading',
  loaded: 'Loading finished',
}

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export function getLoadingOverlayLabels(
  labels: Partial<LoadingOverlayLabels> | undefined,
): LoadingOverlayLabels {
  return mergeTagListLabels(DEFAULT_LOADING_OVERLAY_LABELS, labels)
}

export interface LoadingOverlayState {
  /** The `loading` prop. */
  loading: boolean
  /** Whether the overlay is shown and the region blocked. */
  visible: boolean
}

export interface LoadingOverlayOverlayState extends LoadingOverlayState {
  /** `'starting'` for one frame after the overlay is shown, `'ending'` while it exits. */
  transitionStatus: PresenceTransitionStatus
}

export type LoadingOverlayBlockedChangeReason = typeof REASONS.none

export interface LoadingOverlayBlockedChangeEventDetails {
  reason: LoadingOverlayBlockedChangeReason
  event: Event
}

/**
 * `waiting`: loading, within `delay`. `shown`: loading, and the region is blocked. `holding`: no
 * longer loading, and blocked until `minDuration` has passed.
 */
export type LoadingOverlayPhase = 'idle' | 'waiting' | 'shown' | 'holding'

export interface LoadingOverlayTiming {
  readonly phase: LoadingOverlayPhase
  /**
   * When the wait began, or when the overlay was shown. `null` while idle, and for an overlay the
   * server rendered, which is not held.
   */
  readonly since: number | null
}

export interface LoadingOverlayTimingInput {
  loading: boolean
  /** The ms before the overlay shows. */
  delay: number
  /** The ms it stays once shown. */
  minDuration: number
  /** The time now, in ms. */
  now: number
  /** Whether the overlay is still on the screen, playing its exit. */
  exiting: boolean
}

const IDLE: LoadingOverlayTiming = { phase: 'idle', since: null }

/** The timing an instance starts with; `shown` for an overlay the server rendered. */
export const createLoadingOverlayTiming = (shown: boolean): LoadingOverlayTiming =>
  shown ? { phase: 'shown', since: null } : IDLE

export const isLoadingOverlayBlocked = (timing: LoadingOverlayTiming) =>
  timing.phase === 'shown' || timing.phase === 'holding'

/** A negative time or `NaN` is none. */
const duration = (ms: number) => (ms > 0 ? ms : 0)

/**
 * The timing now. Loading again while the overlay is held keeps it and its clock; loading again
 * while it exits shows it at once, or it would leave and come back.
 */
export function reduceLoadingOverlayTiming(
  timing: LoadingOverlayTiming,
  input: LoadingOverlayTimingInput,
): LoadingOverlayTiming {
  const { loading, now } = input
  const elapsed = timing.since === null ? Infinity : now - timing.since
  if (isLoadingOverlayBlocked(timing)) {
    if (!loading && elapsed >= duration(input.minDuration)) return IDLE
    const phase = loading ? 'shown' : 'holding'
    return phase === timing.phase ? timing : { phase, since: timing.since }
  }
  if (!loading) return IDLE
  if (timing.phase === 'waiting') {
    return elapsed >= duration(input.delay) ? { phase: 'shown', since: now } : timing
  }
  return { phase: input.exiting || !duration(input.delay) ? 'shown' : 'waiting', since: now }
}

/** The ms until the timing changes by itself, `null` when it does not. */
export function getLoadingOverlayWait(
  timing: LoadingOverlayTiming,
  input: LoadingOverlayTimingInput,
): number | null {
  const { phase, since } = timing
  if (since === null || (phase !== 'waiting' && phase !== 'holding')) return null
  const end = since + duration(phase === 'waiting' ? input.delay : input.minDuration)
  return end === Infinity ? null : Math.min(TIMER_MAX_DELAY, Math.max(0, end - input.now))
}

export const LOADING_OVERLAY_CONTENT_WARNING =
  'LoadingOverlay: the overlay is shown and no Content is rendered, so nothing is blocked: the ' +
  'region stays usable under the overlay. Wrap the region in <LoadingOverlay.Content>.'

export const LOADING_OVERLAY_OVERLAY_WARNING =
  'LoadingOverlay: the Content is blocked and no Overlay is rendered, so nothing shows why it ' +
  'does not respond. Render <LoadingOverlay.Overlay> beside the Content.'

export const LOADING_OVERLAY_NESTED_WARNING =
  'LoadingOverlay: the Overlay is inside the Content, which is inert while loading, so its ' +
  'buttons do not work and screen readers skip it. Render <LoadingOverlay.Overlay> beside the ' +
  'Content.'

export interface LoadingOverlayFacts {
  content: boolean
  overlay: boolean
  /** Whether the Overlay is inside the Content. */
  nested: boolean
}

/** The warnings for the parts rendered while the region is blocked. */
export function getLoadingOverlayWarnings(facts: LoadingOverlayFacts): string[] {
  const warnings: string[] = []
  if (!facts.content) warnings.push(LOADING_OVERLAY_CONTENT_WARNING)
  if (!facts.overlay) warnings.push(LOADING_OVERLAY_OVERLAY_WARNING)
  if (facts.nested) warnings.push(LOADING_OVERLAY_NESTED_WARNING)
  return warnings
}
