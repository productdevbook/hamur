import type { DeviceErrorCode } from './device-errors'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import type { HoldInterruptions } from './hold-or-latch'
import {
  fillMediaPlayerLabel,
  formatMediaPlayerTime,
  getMediaPlayerSpokenTime,
} from './media-player'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of VoiceRecorder: the state machine of one take, its clock, the peaks of its
 * waveform, the slide of a hold, the format, the errors and the texts. Nothing here reads the DOM
 * or the clock; `now` is always an argument, in milliseconds.
 */

export type VoiceRecorderStatus =
  | 'unsupported'
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'paused'
  | 'stopping'
  | 'recorded'

export type VoiceRecorderMode = 'toggle' | 'hold'

export type VoiceRecorderTimeType = 'elapsed' | 'remaining'

/** `empty`: nothing was recorded. `recorder`: the browser's recorder failed. */
export type VoiceRecorderError = DeviceErrorCode | 'empty' | 'recorder'

export interface VoiceRecording {
  /** The sound, with the type the browser recorded. */
  readonly file: File
  /** The length in seconds, without the pauses. */
  readonly duration: number
  /** The levels of the waveform, each from 0 to 1. */
  readonly peaks: readonly number[]
}

export type VoiceRecorderChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.release
  | typeof REASONS.limit
  | typeof REASONS.deviceEnded
  | typeof REASONS.cancelPress
  | typeof REASONS.swipe
  | typeof REASONS.escapeKey
  | typeof REASONS.formReset
  | typeof REASONS.imperativeAction
  | typeof REASONS.disabled
  | typeof REASONS.none

export type VoiceRecorderChangeEventDetails = ChangeEventDetails<VoiceRecorderChangeReason>

/** The details of a change of the recording: cancelable. */
export function createVoiceRecorderChangeDetails(
  reason: VoiceRecorderChangeReason,
  event?: Event,
): VoiceRecorderChangeEventDetails {
  return createChangeEventDetails(reason, event)
}

/** The details of a status or an error, which already happened: not cancelable. */
export function createVoiceRecorderReportDetails(
  reason: VoiceRecorderChangeReason,
  event?: Event,
): VoiceRecorderChangeEventDetails {
  return createChangeEventDetails(reason, event, undefined, { cancel() {} })
}

export interface VoiceRecorderActions {
  /** Starts recording, when there is no recording yet. */
  start(): void
  pause(): void
  resume(): void
  /** Stops and keeps the recording. */
  stop(): void
  /** Discards the recording, in progress or finished. */
  cancel(): void
}

export const VOICE_RECORDER_DEFAULTS = {
  mode: 'toggle' as VoiceRecorderMode,
  cancelDistance: 75,
  lockDistance: 50,
  minDuration: 0.5,
  warningTime: 10,
  bars: 48,
}

/** A hold that something interrupts goes on hands-free, so a take is never ended by accident. */
export const VOICE_RECORDER_INTERRUPTIONS: HoldInterruptions = {
  pointercancel: 'latch',
  lostpointercapture: 'latch',
  blur: 'latch',
  escape: 'stop',
}

// The machine

export interface VoiceRecorderMachine {
  /** `recorded` is not here: it is `idle` with a value (`getVoiceRecorderStatus`). */
  readonly phase: 'idle' | 'requesting' | 'recording' | 'paused' | 'stopping'
  readonly error: VoiceRecorderError | null
  /** Whether the press that started the take is still held. */
  readonly holding: boolean
  /** Whether letting go now discards the take. */
  readonly cancelArmed: boolean
  /** Whether the browser or the device muted the microphone. */
  readonly muted: boolean
}

export const VOICE_RECORDER_IDLE: VoiceRecorderMachine = {
  phase: 'idle',
  error: null,
  holding: false,
  cancelArmed: false,
  muted: false,
}

export type VoiceRecorderEvent =
  | { type: 'request'; holding: boolean }
  | { type: 'grant'; muted: boolean }
  | { type: 'pause' }
  | { type: 'resume' }
  | { type: 'stop' }
  /** The recorder delivered the take. */
  | { type: 'settle' }
  | { type: 'cancel' }
  | { type: 'fail'; error: VoiceRecorderError }
  | { type: 'slide'; cancelArmed: boolean }
  /** The hold ended and the take goes on. */
  | { type: 'latch' }
  | { type: 'mute'; muted: boolean }

/** The machine after an event; the same object when the event does not apply. */
export function reduceVoiceRecorder(
  machine: VoiceRecorderMachine,
  event: VoiceRecorderEvent,
): VoiceRecorderMachine {
  const { phase } = machine
  switch (event.type) {
    case 'request':
      return phase === 'idle'
        ? { ...VOICE_RECORDER_IDLE, phase: 'requesting', holding: event.holding }
        : machine
    case 'grant':
      return phase === 'requesting'
        ? { ...machine, phase: 'recording', muted: event.muted }
        : machine
    case 'pause':
      return phase === 'recording' ? { ...machine, phase: 'paused' } : machine
    case 'resume':
      return phase === 'paused' ? { ...machine, phase: 'recording' } : machine
    case 'stop':
      return phase === 'recording' || phase === 'paused'
        ? { ...VOICE_RECORDER_IDLE, phase: 'stopping' }
        : machine
    case 'settle':
      return phase === 'stopping' ? { ...VOICE_RECORDER_IDLE, error: machine.error } : machine
    case 'cancel':
      return phase === 'idle' && machine.error === null ? machine : VOICE_RECORDER_IDLE
    case 'fail':
      return { ...VOICE_RECORDER_IDLE, error: event.error }
    case 'slide':
      return machine.holding && machine.cancelArmed !== event.cancelArmed
        ? { ...machine, cancelArmed: event.cancelArmed }
        : machine
    case 'latch':
      return machine.holding ? { ...machine, holding: false, cancelArmed: false } : machine
    default:
      return machine.muted !== event.muted && isVoiceRecorderCapturing(phase)
        ? { ...machine, muted: event.muted }
        : machine
  }
}

/** Whether a take is being recorded or paused. */
export const isVoiceRecorderCapturing = (status: VoiceRecorderStatus) =>
  status === 'recording' || status === 'paused'

/** Whether a take is under way, from the request to its delivery. */
export const isVoiceRecorderBusy = (status: VoiceRecorderStatus) =>
  isVoiceRecorderCapturing(status) || status === 'requesting' || status === 'stopping'

/** The status: the take's while there is one, else what the value and the browser say. */
export function getVoiceRecorderStatus(input: {
  machine: VoiceRecorderMachine
  recorded: boolean
  /** Why the browser cannot record; `null` when it can or that is not known yet. */
  unsupported: DeviceErrorCode | null
}): VoiceRecorderStatus {
  const { phase } = input.machine
  if (phase !== 'idle') return phase
  if (input.recorded) return 'recorded'
  return input.unsupported ? 'unsupported' : 'idle'
}

/** What the Error shows: the last failure, else why the browser cannot record. */
export function getVoiceRecorderError(input: {
  machine: VoiceRecorderMachine
  recorded: boolean
  unsupported: DeviceErrorCode | null
}): VoiceRecorderError | null {
  return input.machine.error ?? (input.recorded ? null : input.unsupported)
}

export type VoiceRecorderButton = 'trigger' | 'pause' | 'cancel'

/** Whether a press of the button does nothing now. */
export function isVoiceRecorderButtonUnavailable(
  button: VoiceRecorderButton,
  status: VoiceRecorderStatus,
) {
  if (button === 'pause') return !isVoiceRecorderCapturing(status)
  if (button === 'cancel') return status === 'idle' || status === 'unsupported'
  return status === 'recorded' || status === 'stopping' || status === 'unsupported'
}

// The clock

export interface VoiceRecorderClock {
  /** The ms recorded before `startedAt`. */
  readonly elapsed: number
  /** When the recording last started or went on; `null` while paused. */
  readonly startedAt: number | null
}

export const startVoiceRecorderClock = (now: number): VoiceRecorderClock => ({
  elapsed: 0,
  startedAt: now,
})

/** The ms recorded, without the pauses. */
export const getVoiceRecorderElapsed = (clock: VoiceRecorderClock, now: number) =>
  clock.elapsed + (clock.startedAt === null ? 0 : Math.max(0, now - clock.startedAt))

export const pauseVoiceRecorderClock = (
  clock: VoiceRecorderClock,
  now: number,
): VoiceRecorderClock => ({ elapsed: getVoiceRecorderElapsed(clock, now), startedAt: null })

export const resumeVoiceRecorderClock = (
  clock: VoiceRecorderClock,
  now: number,
): VoiceRecorderClock => (clock.startedAt === null ? { ...clock, startedAt: now } : clock)

export interface VoiceRecorderLimit {
  /** The ms of recording until the limit; `null` without one. */
  end: number | null
  /** The ms of recording until the warning; `null` without one, or once it passed. */
  warning: number | null
}

/** What is left of `maxDuration`, and when to warn: never for a limit within the warning time. */
export function getVoiceRecorderLimit(input: {
  elapsed: number
  maxDuration: number | undefined
  warningTime: number
}): VoiceRecorderLimit {
  const { maxDuration, warningTime, elapsed } = input
  if (maxDuration === undefined || !(maxDuration > 0) || !Number.isFinite(maxDuration)) {
    return { end: null, warning: null }
  }
  const warnAt = (maxDuration - warningTime) * 1000
  return {
    end: Math.max(0, maxDuration * 1000 - elapsed),
    warning: warningTime > 0 && warnAt > 0 && elapsed < warnAt ? warnAt - elapsed : null,
  }
}

// The waveform

const clampLevel = (level: number) => (level > 0 ? Math.min(1, level) : 0)

/** The level of a block of samples, 0 to 1: the largest distance from silence. */
export function getVoiceRecorderLevel(samples: ArrayLike<number>) {
  let level = 0
  for (let index = 0; index < samples.length; index += 1) {
    const distance = Math.abs(samples[index])
    if (distance > level) level = distance
  }
  return clampLevel(level)
}

/** The level in four steps, for a reader who asked for less motion. */
export const getVoiceRecorderSteppedLevel = (level: number) => Math.ceil(clampLevel(level) * 4) / 4

/** `count` levels out of any number of them: the largest of each group, or each one repeated. */
export function resampleVoiceRecorderPeaks(levels: readonly number[], count: number): number[] {
  const result: number[] = []
  for (let index = 0; index < count; index += 1) {
    const from = Math.floor((index * levels.length) / count)
    const to = Math.max(from + 1, Math.floor(((index + 1) * levels.length) / count))
    let level = 0
    for (let at = from; at < to && at < levels.length; at += 1) level = Math.max(level, levels[at])
    result.push(clampLevel(level))
  }
  return result
}

/**
 * The levels of a take of any length in a bounded list: once it is full, neighbours are merged and
 * each entry stands for twice as many levels.
 */
export class VoiceRecorderPeaks {
  private levels: number[] = []
  private span = 1
  private pending = 0
  private count = 0

  constructor(private readonly capacity: number) {}

  add(level: number) {
    this.pending = Math.max(this.pending, clampLevel(level))
    this.count += 1
    if (this.count < this.span) return
    this.levels.push(this.pending)
    this.pending = 0
    this.count = 0
    if (this.levels.length < this.capacity * 2) return
    this.levels = resampleVoiceRecorderPeaks(this.levels, this.capacity)
    this.span *= 2
  }

  get size() {
    return this.levels.length
  }

  /** The take's `peaks`. */
  read(count: number) {
    const levels = this.count > 0 ? [...this.levels, this.pending] : this.levels
    return resampleVoiceRecorderPeaks(levels, count)
  }
}

/** The live levels, the newest last and silence before the first: `level` pushes the oldest out. */
export const pushVoiceRecorderLevel = (levels: readonly number[], level: number, count: number) => [
  ...Array.from({ length: Math.max(0, count - 1 - levels.length) }, () => 0),
  ...(count > 1 ? levels.slice(-(count - 1)) : []),
  clampLevel(level),
]

export interface VoiceRecorderBar {
  x: number
  y: number
  width: number
  height: number
}

const BAR_WIDTH = 0.6
const MIN_BAR_HEIGHT = 4

/** The bars drawn for the levels, in the units of `getVoiceRecorderViewBox`. */
export const getVoiceRecorderBars = (levels: readonly number[]): VoiceRecorderBar[] =>
  levels.map((level, index) => {
    const height = Math.max(MIN_BAR_HEIGHT, Math.round(clampLevel(level) * 1000) / 10)
    return {
      x: Math.round((index + (1 - BAR_WIDTH) / 2) * 10) / 10,
      y: Math.round((100 - height) * 50) / 100,
      width: BAR_WIDTH,
      height,
    }
  })

export const getVoiceRecorderViewBox = (count: number) => `0 0 ${count} 100`

/** The count of bars: `bars` as a whole number, at least one. */
export const getVoiceRecorderBarCount = (bars: number) =>
  Number.isFinite(bars) ? Math.max(1, Math.floor(bars)) : VOICE_RECORDER_DEFAULTS.bars

// The slide

export interface VoiceRecorderSlide {
  /** 0 to 1 of the way to discard. */
  cancelProgress: number
  /** 0 to 1 of the way to lock. */
  lockProgress: number
  cancelArmed: boolean
  locked: boolean
}

const progress = (travel: number, distance: number) =>
  distance > 0 ? Math.min(1, Math.max(0, travel / distance)) : 0

/**
 * Where a held pointer is after moving by `dx`, `dy`: toward the inline start arms the discard,
 * up locks. The longer of the two movements counts, so a diagonal never does both.
 */
export function getVoiceRecorderSlide(input: {
  dx: number
  dy: number
  rtl: boolean
  cancelDistance: number
  lockDistance: number
}): VoiceRecorderSlide {
  const back = Math.max(0, input.rtl ? input.dx : -input.dx)
  const up = Math.max(0, -input.dy)
  const cancelProgress = back >= up ? progress(back, input.cancelDistance) : 0
  const lockProgress = up > back ? progress(up, input.lockDistance) : 0
  return {
    cancelProgress,
    lockProgress,
    cancelArmed: cancelProgress === 1,
    locked: lockProgress === 1,
  }
}

// The file

/** The first type of the preference the browser records, `undefined` for the browser's own. */
export function getVoiceRecorderMimeType(
  preference: string | readonly string[] | undefined,
  isSupported: (type: string) => boolean,
): string | undefined {
  if (preference === undefined) return undefined
  const types = typeof preference === 'string' ? [preference] : preference
  return types.find((type) => type !== '' && isSupported(type))
}

const EXTENSIONS: Record<string, string> = {
  'audio/webm': 'webm',
  'video/webm': 'webm',
  'audio/mp4': 'm4a',
  'video/mp4': 'mp4',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
}

/** The name of the file, with the extension of the type the browser recorded. */
export function getVoiceRecorderFileName(type: string) {
  const extension = EXTENSIONS[type.split(';')[0].trim().toLowerCase()]
  return extension ? `voice-message.${extension}` : 'voice-message'
}

// The errors

const REQUEST_ERRORS: Record<string, VoiceRecorderError> = {
  NotAllowedError: 'not-allowed',
  SecurityError: 'not-allowed',
  NotFoundError: 'not-found',
  OverconstrainedError: 'not-found',
  NotReadableError: 'in-use',
  AbortError: 'in-use',
}

/** The error for a rejected request of the microphone. */
export const getVoiceRecorderRequestError = (error: unknown): VoiceRecorderError =>
  REQUEST_ERRORS[(error as { name?: string } | null)?.name ?? ''] ?? 'recorder'

/** Why the browser cannot record here, `null` when it can. */
export function getVoiceRecorderSupport(input: {
  secure: boolean
  microphone: boolean
  recorder: boolean
}): DeviceErrorCode | null {
  if (!input.secure) return 'insecure-context'
  return input.microphone && input.recorder ? null : 'unsupported'
}

// The texts

export interface VoiceRecorderLabels {
  /** Names the Root when no Field label does. */
  root: string
  trigger: string
  pause: string
  resume: string
  cancel: string
  /** The spoken Time; `{time}` is the long form. */
  elapsed: string
  remaining: string
  /** Announced when recording starts while focus is not on the Trigger. */
  recording: string
  paused: string
  resumed: string
  /** `{duration}` is the long form. */
  stopped: string
  discarded: string
  /** Announced `warningTime` before the limit. */
  timeLeft: string
  limitReached: string
  /** The microphone was disconnected and what was recorded is kept. */
  deviceEnded: string
  /** The validation message of a form submitted while recording. */
  unfinished: string
  errorUnsupported: string
  errorInsecureContext: string
  errorNotAllowed: string
  errorNotFound: string
  errorInUse: string
  errorEmpty: string
  errorRecorder: string
}

export const DEFAULT_VOICE_RECORDER_LABELS: VoiceRecorderLabels = {
  root: 'Voice message',
  trigger: 'Record voice message',
  pause: 'Pause recording',
  resume: 'Resume recording',
  cancel: 'Discard recording',
  elapsed: '{time} recorded',
  remaining: '{time} left',
  recording: 'Recording',
  paused: 'Paused',
  resumed: 'Recording resumed',
  stopped: 'Recording stopped, {duration}',
  discarded: 'Recording discarded',
  timeLeft: '{time} left',
  limitReached: 'Time limit reached',
  deviceEnded: 'The microphone was disconnected. Recording stopped, {duration}',
  unfinished: 'Stop the recording first.',
  errorUnsupported: 'This browser cannot record audio.',
  errorInsecureContext: 'Recording needs a secure connection (HTTPS).',
  errorNotAllowed: 'Microphone access is blocked. Allow it in the browser settings and try again.',
  errorNotFound: 'No microphone was found.',
  errorInUse: 'The microphone is not available. Another app may be using it.',
  errorEmpty: 'Nothing was recorded. Try again.',
  errorRecorder: 'The recording failed. Try again.',
}

export const getVoiceRecorderLabels = (
  labels: Partial<VoiceRecorderLabels> | undefined,
): VoiceRecorderLabels => mergeTagListLabels(DEFAULT_VOICE_RECORDER_LABELS, labels)

const ERROR_LABELS = {
  unsupported: 'errorUnsupported',
  'insecure-context': 'errorInsecureContext',
  'not-allowed': 'errorNotAllowed',
  'not-found': 'errorNotFound',
  'in-use': 'errorInUse',
  empty: 'errorEmpty',
  recorder: 'errorRecorder',
} as const satisfies Record<VoiceRecorderError, keyof VoiceRecorderLabels>

export const getVoiceRecorderErrorLabel = (
  error: VoiceRecorderError,
  labels: VoiceRecorderLabels,
) => labels[ERROR_LABELS[error]]

/** The name of a button. The Trigger's never changes: `aria-pressed` says whether it records. */
export const getVoiceRecorderButtonName = (
  button: VoiceRecorderButton,
  status: VoiceRecorderStatus,
  labels: VoiceRecorderLabels,
) => (button === 'pause' && status === 'paused' ? labels.resume : labels[button])

export type VoiceRecorderAnnouncement =
  | 'recording'
  | 'paused'
  | 'resumed'
  | 'stopped'
  | 'discarded'
  | 'timeLeft'
  | 'limitReached'
  | 'deviceEnded'

/** An announcement, with `seconds` in its long form; `''` for a label that is empty. */
export const getVoiceRecorderAnnouncement = (
  kind: VoiceRecorderAnnouncement,
  seconds: number,
  labels: VoiceRecorderLabels,
  locale: Intl.LocalesArgument | undefined,
) => {
  const time = getMediaPlayerSpokenTime(Math.floor(seconds), locale)
  return fillMediaPlayerLabel(labels[kind], { time, duration: time })
}

export interface VoiceRecorderTimeText {
  /** The digits, `aria-hidden`. */
  drawn: string
  /** The visually hidden long form. */
  spoken: string
}

/** What a Time draws and says; without a limit, `remaining` is the elapsed time. */
export function getVoiceRecorderTimeText(input: {
  type: VoiceRecorderTimeType
  /** The seconds recorded. */
  elapsed: number
  maxDuration: number | undefined
  labels: VoiceRecorderLabels
  locale: Intl.LocalesArgument | undefined
}): VoiceRecorderTimeText {
  const { labels, locale, maxDuration } = input
  const elapsed = Math.floor(input.elapsed)
  const remaining = input.type === 'remaining' && maxDuration !== undefined
  const seconds = remaining ? Math.max(0, Math.ceil(maxDuration - elapsed)) : elapsed
  return {
    drawn: formatMediaPlayerTime(seconds, seconds >= 3600, locale),
    spoken: fillMediaPlayerLabel(remaining ? labels.remaining : labels.elapsed, {
      time: getMediaPlayerSpokenTime(seconds, locale),
    }),
  }
}

export const VOICE_RECORDER_STATUS_WARNING =
  'VoiceRecorder: a recording started with no `VoiceRecorder.Status` mounted, so screen reader ' +
  'users are not told when it stops, is discarded or reaches its limit. Render one ' +
  '<VoiceRecorder.Status /> inside the Root.'
