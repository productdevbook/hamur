import type { TextDirection } from './direction'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import type { StateAttributesMapping } from './props'

export type MarqueeOrientation = 'horizontal' | 'vertical'

export type MarqueePlayingChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.focusIn
  | typeof REASONS.initial
  | typeof REASONS.reducedMotion
  | typeof REASONS.complete
  | typeof REASONS.imperativeAction

export type MarqueePlayingChangeEventDetails = ChangeEventDetails<MarqueePlayingChangeReason>

export function createMarqueePlayingChangeDetails(
  reason: MarqueePlayingChangeReason,
  options: { event?: Event | undefined; trigger?: Element | undefined } = {},
): MarqueePlayingChangeEventDetails {
  return createChangeEventDetails(
    reason,
    options.event,
    options.trigger,
    reason === REASONS.complete ? { cancel() {} } : undefined,
  )
}

export interface MarqueeLabels {
  /** The PlayControl's name while playing. */
  pause: string
  /** The PlayControl's name otherwise. */
  play: string
}

export const DEFAULT_MARQUEE_LABELS: MarqueeLabels = {
  pause: 'Pause scrolling',
  play: 'Start scrolling',
}

export function getMarqueeLabels(labels: Partial<MarqueeLabels> | undefined): MarqueeLabels {
  return {
    pause: labels?.pause ?? DEFAULT_MARQUEE_LABELS.pause,
    play: labels?.play ?? DEFAULT_MARQUEE_LABELS.play,
  }
}

export function getMarqueePlayControlName(labels: MarqueeLabels, playing: boolean) {
  return playing ? labels.pause : labels.play
}

export function isMarqueePlayControlNamed(options: {
  label: string | undefined
  labelledBy: string | undefined
  text: string
}) {
  return options.label != null || options.labelledBy != null || options.text.trim() !== ''
}

export interface MarqueeRootActions {
  play(): void
  pause(): void
  restart(): void
}

export interface MarqueeState {
  playing: boolean
  paused: boolean
  orientation: MarqueeOrientation
  reverse: boolean
  overflowing: boolean
  completed: boolean
  reducedMotion: boolean
}

export const marqueeStateAttributesMapping: StateAttributesMapping<MarqueeState> = {
  reducedMotion: (value) => (value ? { 'data-reduced-motion': '' } : null),
}

export const MARQUEE_ANIMATION_NAME = 'base-ui-marquee'

export const MARQUEE_CSS = `@keyframes ${MARQUEE_ANIMATION_NAME}{from{translate:0 0}to{translate:var(--marquee-translate)}}`

export const MARQUEE_MAX_COPIES = 50

export const MARQUEE_DEFAULT_SPEED = 50

export interface MarqueeSizes {
  viewportSize: number
  contentSize: number
  gap: number
}

export function isMarqueeOverflowing(sizes: Pick<MarqueeSizes, 'viewportSize' | 'contentSize'>) {
  return sizes.contentSize > sizes.viewportSize
}

export function getMarqueeCopyCount(sizes: MarqueeSizes & { overflowOnly: boolean }) {
  const pitch = sizes.contentSize + sizes.gap
  if (pitch < 1 || (sizes.overflowOnly && !isMarqueeOverflowing(sizes))) {
    return { count: 0, capped: false }
  }
  const needed = Math.max(1, Math.ceil(sizes.viewportSize / pitch))
  return needed > MARQUEE_MAX_COPIES
    ? { count: MARQUEE_MAX_COPIES, capped: true }
    : { count: needed, capped: false }
}

export function isMarqueeViewportSizedByContent(sizes: MarqueeSizes & { copies: number }) {
  const drawn = (sizes.copies + 1) * (sizes.contentSize + sizes.gap) - sizes.gap
  return Math.abs(sizes.viewportSize - drawn) < 0.5
}

export function isMarqueeSpeedValid(speed: number) {
  return typeof speed === 'number' && Number.isFinite(speed) && speed > 0
}

export function resolveMarqueeSpeed(speed: number) {
  return isMarqueeSpeedValid(speed) ? speed : MARQUEE_DEFAULT_SPEED
}

export function isMarqueeLoopCountValid(loopCount: number) {
  return typeof loopCount === 'number' && loopCount >= 0
}

export function resolveMarqueeLoopCount(loopCount: number) {
  return isMarqueeLoopCountValid(loopCount) ? loopCount : Infinity
}

export function getMarqueeDuration(pitch: number, speed: number) {
  return pitch < 1 ? 0 : pitch / resolveMarqueeSpeed(speed)
}

export function getMarqueeTranslate(orientation: MarqueeOrientation, direction: TextDirection) {
  if (orientation === 'vertical') {
    return '0 calc(-100% - var(--marquee-gap))'
  }
  return direction === 'rtl'
    ? 'calc(100% + var(--marquee-gap)) 0'
    : 'calc(-100% - var(--marquee-gap)) 0'
}

export function getMarqueeIterationCount(loopCount: number) {
  const resolved = resolveMarqueeLoopCount(loopCount)
  return resolved === Infinity ? 'infinite' : String(resolved)
}

export function getMarqueeTotalDuration(loopCount: number, duration: number) {
  const resolved = resolveMarqueeLoopCount(loopCount)
  if (resolved === 0) {
    return 0
  }
  return resolved === Infinity ? Infinity : resolved * duration
}

export interface MarqueePlaybackState {
  playing: boolean
  hovered: boolean
  pressed: boolean
  userStarted: boolean
  completed: boolean
}

export type MarqueePlaybackEvent =
  | { type: 'hover-start' }
  | { type: 'hover-end' }
  | { type: 'press-start' }
  | { type: 'press-end' }
  | { type: 'focus-visible-in' }
  | { type: 'control-press' }
  | { type: 'reduced-motion-initial' }
  | { type: 'reduced-motion-change' }
  | { type: 'complete' }
  | { type: 'play' }
  | { type: 'pause' }
  | { type: 'restart' }
  | { type: 'sync'; playing: boolean }

export interface MarqueePlaybackResult {
  state: MarqueePlaybackState
  change: { playing: boolean; reason: MarqueePlayingChangeReason } | null
  restart: boolean
}

export function getInitialMarqueePlaybackState(playing: boolean): MarqueePlaybackState {
  return { playing, hovered: false, pressed: false, userStarted: false, completed: false }
}

function unchanged(state: MarqueePlaybackState): MarqueePlaybackResult {
  return { state, change: null, restart: false }
}

function setPlaying(
  state: MarqueePlaybackState,
  playing: boolean,
  reason: MarqueePlayingChangeReason,
  userStarted = false,
): MarqueePlaybackResult {
  if (state.playing === playing) {
    return unchanged(state)
  }
  const restart = playing && state.completed
  return {
    state: { ...state, playing, userStarted, completed: playing ? false : state.completed },
    change: { playing, reason },
    restart,
  }
}

export function reduceMarqueePlayback(
  state: MarqueePlaybackState,
  event: MarqueePlaybackEvent,
): MarqueePlaybackResult {
  switch (event.type) {
    case 'hover-start':
      return unchanged({ ...state, hovered: true })
    case 'hover-end':
      return unchanged({ ...state, hovered: false })
    case 'press-start':
      return unchanged({ ...state, pressed: true })
    case 'press-end':
      return unchanged({ ...state, pressed: false })
    case 'focus-visible-in':
      return state.userStarted ? unchanged(state) : setPlaying(state, false, REASONS.focusIn)
    case 'control-press':
      return setPlaying(state, !state.playing, REASONS.triggerPress, !state.playing)
    case 'reduced-motion-initial':
      return setPlaying(state, false, REASONS.initial)
    case 'reduced-motion-change':
      return setPlaying(state, false, REASONS.reducedMotion)
    case 'complete':
      return {
        state: { ...state, playing: false, userStarted: false, completed: true },
        change: state.playing ? { playing: false, reason: REASONS.complete } : null,
        restart: false,
      }
    case 'play':
      return setPlaying(state, true, REASONS.imperativeAction)
    case 'pause':
      return setPlaying(state, false, REASONS.imperativeAction)
    case 'restart': {
      const result = setPlaying(state, true, REASONS.imperativeAction)
      return { ...result, state: { ...result.state, completed: false }, restart: true }
    }
    case 'sync':
      if (state.playing === event.playing) {
        return unchanged(state)
      }
      return {
        state: {
          ...state,
          playing: event.playing,
          userStarted: false,
          completed: event.playing ? false : state.completed,
        },
        change: null,
        restart: event.playing && state.completed,
      }
    default:
      return unchanged(state)
  }
}

export function isMarqueeHeld(state: MarqueePlaybackState) {
  return (state.hovered || state.pressed) && !state.userStarted
}

export function getMarqueeMotionStatus(
  state: MarqueePlaybackState,
  measured: boolean,
  canMove: boolean,
) {
  const held = isMarqueeHeld(state)
  return {
    moving: state.playing && !held && measured && canMove && !state.completed,
    paused: state.playing && held,
  }
}

export function getMarqueeTimeAfterDuration(
  currentTime: number,
  oldDuration: number,
  newDuration: number,
) {
  if (oldDuration <= 0 || newDuration <= 0) {
    return 0
  }
  return (currentTime / oldDuration) * newDuration
}

export function getMarqueeTimeAfterReverse(currentTime: number, duration: number) {
  if (duration <= 0) {
    return 0
  }
  const iteration = Math.floor(currentTime / duration)
  const progress = currentTime - iteration * duration
  return iteration * duration + (progress === 0 ? 0 : duration - progress)
}

export function getMarqueeRevealTime(options: {
  currentTime: number
  itemStart: number
  itemEnd: number
  viewportSize: number
  pitch: number
  duration: number
  direction: TextDirection
  reverse: boolean
}): number | null {
  const { currentTime, viewportSize, pitch, duration, reverse } = options
  if (pitch <= 0 || duration <= 0) {
    return null
  }
  const rtl = options.direction === 'rtl'
  const start = rtl ? viewportSize - options.itemEnd : options.itemStart
  const end = rtl ? viewportSize - options.itemStart : options.itemEnd
  let shift: number
  if (end - start > viewportSize || start < 0) {
    shift = -start
  } else if (end > viewportSize) {
    shift = viewportSize - end
  } else {
    return null
  }
  const iteration = Math.floor(currentTime / duration)
  const progress = (currentTime - iteration * duration) / duration
  const offset = -(reverse ? 1 - progress : progress) * pitch
  const target = Math.min(0, Math.max(-pitch, offset + shift))
  let nextProgress = -target / pitch
  if (reverse) {
    nextProgress = 1 - nextProgress
  }
  if (nextProgress >= 1) {
    nextProgress = 0
  }
  return iteration * duration + nextProgress * duration
}
