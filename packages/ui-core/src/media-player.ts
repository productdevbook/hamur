import { isComposingKeyEvent } from './hotkeys'
import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { formatTimerDigital, formatTimerLong, getTimerUnits, toTimerDurationString } from './timer'

export type MediaPlayerError = 'aborted' | 'network' | 'decode' | 'unsupported'

export type MediaPlayerTimeType = 'current' | 'duration' | 'remaining'

export type MediaPlayerTextTrackKind = 'captions' | 'subtitles'

export interface MediaPlayerTextTrack {
  id: string
  kind: MediaPlayerTextTrackKind
  label: string
  language: string
}

export type MediaPlayerChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.keyboard
  | typeof REASONS.drag
  | typeof REASONS.trackPress
  | typeof REASONS.inputChange
  | typeof REASONS.imperativeAction
  | typeof REASONS.media
  | typeof REASONS.none

export type MediaPlayerChangeEventDetails = ChangeEventDetails<MediaPlayerChangeReason>

/** The details of a setting's change: cancelable (row 6). */
export function createMediaPlayerChangeDetails(
  reason: MediaPlayerChangeReason,
  event?: Event,
): MediaPlayerChangeEventDetails {
  return createChangeEventDetails(reason, event)
}

/** The details of a transport report, after the element changed: not cancelable (row 8). */
export function createMediaPlayerReportDetails(
  reason: MediaPlayerChangeReason,
  event?: Event,
): MediaPlayerChangeEventDetails {
  return createChangeEventDetails(reason, event, undefined, { cancel() {} })
}

export interface MediaPlayerActions {
  play(): Promise<void>
  pause(): void
  togglePlaying(): Promise<void>
  seek(time: number): void
  seekBy(delta: number): void
  requestFullscreen(): Promise<void>
  exitFullscreen(): Promise<void>
  requestPictureInPicture(): Promise<void>
  exitPictureInPicture(): Promise<void>
}

export interface MediaPlayerRootState {
  playing: boolean
  paused: boolean
  ended: boolean
  loading: boolean
  waiting: boolean
  seeking: boolean
  error: MediaPlayerError | null
  currentTime: number
  duration: number
  muted: boolean
  volume: number
  playbackRate: number
  textTrack: string | null
  textTracks: readonly MediaPlayerTextTrack[]
  fullscreen: boolean
  pictureInPicture: boolean
  idle: boolean
  live: boolean
  disabled: boolean
}

export interface MediaPlayerButtonState {
  disabled: boolean
  unavailable: boolean
}

export interface MediaPlayerLabels {
  player: string
  play: string
  pause: string
  mute: string
  unmute: string
  seek: string
  /** `{current}` and `{duration}` are the long forms. */
  seekValue: string
  /** `{time}` is the long form of the amount. */
  seekForward: string
  seekBackward: string
  volume: string
  muted: string
  showCaptions: string
  hideCaptions: string
  enterFullscreen: string
  exitFullscreen: string
  enterPictureInPicture: string
  exitPictureInPicture: string
  currentTime: string
  duration: string
  remaining: string
  unknownTime: string
  unknownDuration: string
  playing: string
  paused: string
  unmuted: string
  /** `{value}` is the percent. */
  volumeValue: string
  captionsOn: string
  captionsOff: string
  seekedTo: string
  fullscreen: string
  errorAborted: string
  errorNetwork: string
  errorDecode: string
  errorUnsupported: string
}

export const DEFAULT_MEDIA_PLAYER_LABELS: MediaPlayerLabels = {
  player: 'Media player',
  play: 'Play',
  pause: 'Pause',
  mute: 'Mute',
  unmute: 'Unmute',
  seek: 'Seek',
  seekValue: '{current} of {duration}',
  seekForward: 'Forward {time}',
  seekBackward: 'Back {time}',
  volume: 'Volume',
  muted: 'Muted',
  showCaptions: 'Show captions',
  hideCaptions: 'Hide captions',
  enterFullscreen: 'Enter fullscreen',
  exitFullscreen: 'Exit fullscreen',
  enterPictureInPicture: 'Enter picture-in-picture',
  exitPictureInPicture: 'Exit picture-in-picture',
  currentTime: '{time} elapsed',
  duration: '{time} total',
  remaining: '{time} remaining',
  unknownTime: '--:--',
  unknownDuration: 'Unknown duration',
  playing: 'Playing',
  paused: 'Paused',
  unmuted: 'Unmuted',
  volumeValue: 'Volume {value}',
  captionsOn: 'Captions on',
  captionsOff: 'Captions off',
  seekedTo: '{time}',
  fullscreen: 'Fullscreen',
  errorAborted: 'The media was aborted.',
  errorNetwork: 'A network error stopped the media.',
  errorDecode: 'The media could not be decoded.',
  errorUnsupported: 'The media format is not supported.',
}

export function getMediaPlayerLabels(
  labels: Partial<MediaPlayerLabels> | undefined,
): MediaPlayerLabels {
  const merged = { ...DEFAULT_MEDIA_PLAYER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as Array<keyof MediaPlayerLabels>) {
      const value = labels[key]
      if (value !== undefined) {
        merged[key] = value
      }
    }
  }
  return merged
}

export function fillMediaPlayerLabel(template: string, values: Record<string, string>) {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '')
}

const MEDIA_ERRORS: Record<number, MediaPlayerError> = {
  1: 'aborted',
  2: 'network',
  3: 'decode',
  4: 'unsupported',
}

/** `MediaError.code` as the Root's `error` (row 15). */
export function getMediaPlayerError(code: number | null | undefined): MediaPlayerError | null {
  return code == null ? null : (MEDIA_ERRORS[code] ?? null)
}

const ERROR_LABELS = {
  aborted: 'errorAborted',
  network: 'errorNetwork',
  decode: 'errorDecode',
  unsupported: 'errorUnsupported',
} as const

export function getMediaPlayerErrorLabel(error: MediaPlayerError, labels: MediaPlayerLabels) {
  return labels[ERROR_LABELS[error]]
}

export function isMediaPlayerLive(duration: number) {
  return duration === Infinity
}

export function isMediaPlayerDurationKnown(duration: number) {
  return Number.isFinite(duration)
}

/** Row 27: a finite duration above 0, a seekable range and no error. */
export function isMediaPlayerSeekable(options: {
  duration: number
  seekableLength: number
  error: MediaPlayerError | null
}) {
  return (
    Number.isFinite(options.duration) &&
    options.duration > 0 &&
    options.seekableLength > 0 &&
    options.error === null
  )
}

export function clampMediaPlayerTime(time: number, duration: number) {
  return Math.min(duration, Math.max(0, time))
}

export function clampMediaPlayerVolume(volume: number) {
  return Math.min(1, Math.max(0, volume))
}

/** Row 45's volume keys: from the shown volume (0 while muted), clamped, without float drift. */
export function getMediaPlayerNextVolume(volume: number, muted: boolean, delta: number) {
  const base = muted ? 0 : volume
  return clampMediaPlayerVolume(Math.round((base + delta) * 1e6) / 1e6)
}

/** The end of the buffered range holding `time`, else of the last one ending before it (row 41). */
export function getMediaPlayerBufferedEnd(
  ranges: ReadonlyArray<readonly [number, number]>,
  time: number,
) {
  let end = 0
  for (const [start, finish] of ranges) {
    if (time >= start && time <= finish) {
      return finish
    }
    if (finish <= time) {
      end = finish
    }
  }
  return end
}

export function getMediaPlayerBufferedPercent(
  ranges: ReadonlyArray<readonly [number, number]>,
  time: number,
  duration: number,
) {
  const known = Number.isFinite(duration) && duration > 0
  return `${known ? (getMediaPlayerBufferedEnd(ranges, time) / duration) * 100 : 0}%`
}

/** The long form of whole seconds ("1 minute, 30 seconds"; "0 seconds"), hours never wrapped. */
export function getMediaPlayerSpokenTime(
  seconds: number,
  locale: Intl.LocalesArgument | undefined,
) {
  return formatTimerLong(getTimerUnits(Math.max(0, seconds) * 1000, 'hours'), locale)
}

/** The digits of whole seconds: minutes and seconds, with hours when `hours`; negative with the minus sign. */
export function formatMediaPlayerTime(
  seconds: number,
  hours: boolean,
  locale: Intl.LocalesArgument | undefined,
) {
  const units = hours
    ? (['hours', 'minutes', 'seconds'] as const)
    : (['minutes', 'seconds'] as const)
  return formatTimerDigital(getTimerUnits(seconds * 1000, 'hours'), units, locale)
}

export interface MediaPlayerTimeParts {
  unknown: boolean
  /** The digits, `aria-hidden`. */
  drawn: string
  /** The visually hidden long form. */
  spoken: string
  /** The HTML duration string, `undefined` while unknown. */
  dateTime: string | undefined
}

/** Row 42 and 43: what a Time of `type` draws and says. */
export function getMediaPlayerTimeParts(options: {
  type: MediaPlayerTimeType
  currentTime: number
  duration: number
  labels: MediaPlayerLabels
  locale: Intl.LocalesArgument | undefined
}): MediaPlayerTimeParts {
  const { type, duration, labels, locale } = options
  const known = isMediaPlayerDurationKnown(duration)
  const current = Math.floor(options.currentTime)
  const hours = (known && duration >= 3600) || current >= 3600
  if (type !== 'current' && !known) {
    return {
      unknown: true,
      drawn: labels.unknownTime,
      spoken: labels.unknownDuration,
      dateTime: undefined,
    }
  }
  let seconds = current
  let template = labels.currentTime
  if (type === 'duration') {
    seconds = Math.floor(duration)
    template = labels.duration
  } else if (type === 'remaining') {
    seconds = Math.max(0, Math.ceil(duration - options.currentTime))
    template = labels.remaining
  }
  return {
    unknown: false,
    drawn: formatMediaPlayerTime(type === 'remaining' ? -seconds : seconds, hours, locale),
    spoken: fillMediaPlayerLabel(template, { time: getMediaPlayerSpokenTime(seconds, locale) }),
    dateTime: toTimerDurationString(seconds * 1000),
  }
}

/** Row 39: "{current} of {duration}" in whole seconds, the current time alone while unknown. */
export function getMediaPlayerSeekValueText(options: {
  currentTime: number
  duration: number
  labels: MediaPlayerLabels
  locale: Intl.LocalesArgument | undefined
}) {
  const { labels, locale } = options
  const current = getMediaPlayerSpokenTime(Math.floor(options.currentTime), locale)
  if (!isMediaPlayerDurationKnown(options.duration)) {
    return current
  }
  return fillMediaPlayerLabel(labels.seekValue, {
    current,
    duration: getMediaPlayerSpokenTime(Math.floor(options.duration), locale),
  })
}

export function formatMediaPlayerPercent(value: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
}

/** Row 40: the locale's percent, or "Muted". */
export function getMediaPlayerVolumeValueText(options: {
  volume: number
  muted: boolean
  labels: MediaPlayerLabels
  locale: Intl.LocalesArgument | undefined
}) {
  return options.muted
    ? options.labels.muted
    : formatMediaPlayerPercent(options.volume, options.locale)
}

export type MediaPlayerToggleKind = 'play' | 'mute' | 'captions' | 'pictureInPicture' | 'fullscreen'

/** Row 19: what a press does now. */
export function getMediaPlayerButtonName(
  kind: MediaPlayerToggleKind,
  active: boolean,
  labels: MediaPlayerLabels,
) {
  switch (kind) {
    case 'play':
      return active ? labels.pause : labels.play
    case 'mute':
      return active ? labels.unmute : labels.mute
    case 'captions':
      return active ? labels.hideCaptions : labels.showCaptions
    case 'pictureInPicture':
      return active ? labels.exitPictureInPicture : labels.enterPictureInPicture
    default:
      return active ? labels.exitFullscreen : labels.enterFullscreen
  }
}

/** Row 23: "Forward {time}" or "Back {time}" with the long form of the amount. */
export function getMediaPlayerSeekButtonName(
  amount: number,
  labels: MediaPlayerLabels,
  locale: Intl.LocalesArgument | undefined,
) {
  return fillMediaPlayerLabel(amount < 0 ? labels.seekBackward : labels.seekForward, {
    time: getMediaPlayerSpokenTime(Math.abs(amount), locale),
  })
}

/** Row 20: a button with text outside `aria-hidden` descendants, or a name prop, is named. */
export function isMediaPlayerButtonNamed(options: {
  label: string | undefined
  labelledBy: string | undefined
  text: string
}) {
  return options.label != null || options.labelledBy != null || options.text.trim() !== ''
}

export function isMediaPlayerCaptionKind(kind: string): kind is MediaPlayerTextTrackKind {
  return kind === 'captions' || kind === 'subtitles'
}

/** Row 34: the track's `id`, else `track-{n}` by its position in `textTracks`. */
export function getMediaPlayerTextTrackKey(id: string, index: number) {
  return id || `track-${index}`
}

/** Row 37: hide, else the last shown track, else the first captions, else the first subtitles. */
export function getMediaPlayerCaptionsToggle(
  tracks: readonly MediaPlayerTextTrack[],
  current: string | null,
  lastShown: string | null,
): string | null {
  if (current != null) {
    return null
  }
  if (lastShown != null && tracks.some((track) => track.id === lastShown)) {
    return lastShown
  }
  return (
    tracks.find((track) => track.kind === 'captions')?.id ??
    tracks.find((track) => track.kind === 'subtitles')?.id ??
    null
  )
}

export type MediaPlayerKeyAction =
  | { type: 'toggle-playing' }
  | { type: 'toggle-muted' }
  | { type: 'toggle-fullscreen' }
  | { type: 'toggle-captions' }
  | { type: 'seek-by'; value: number }
  | { type: 'seek-to'; value: number }
  | { type: 'volume-by'; value: number }

/**
 * Row 45's map. The modifier, composing and `defaultPrevented` rules of row 44 are here; the
 * target rules need the DOM and are dom's.
 */
export function getMediaPlayerKeyAction(
  event: {
    key: string
    ctrlKey: boolean
    metaKey: boolean
    altKey: boolean
    isComposing: boolean
    defaultPrevented: boolean
  },
  options: { seekStep: number; volumeStep: number; duration: number },
): MediaPlayerKeyAction | null {
  if (
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    isComposingKeyEvent(event as KeyboardEvent) ||
    event.defaultPrevented
  ) {
    return null
  }
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
  switch (key) {
    case ' ':
    case 'k':
      return { type: 'toggle-playing' }
    case 'm':
      return { type: 'toggle-muted' }
    case 'f':
      return { type: 'toggle-fullscreen' }
    case 'c':
      return { type: 'toggle-captions' }
    case 'ArrowLeft':
      return { type: 'seek-by', value: -options.seekStep }
    case 'ArrowRight':
      return { type: 'seek-by', value: options.seekStep }
    case 'Home':
      return { type: 'seek-to', value: 0 }
    case 'End':
      return { type: 'seek-to', value: options.duration }
    case 'ArrowUp':
      return { type: 'volume-by', value: options.volumeStep }
    case 'ArrowDown':
      return { type: 'volume-by', value: -options.volumeStep }
    default:
      if (/^[0-9]$/.test(key)) {
        return { type: 'seek-to', value: (Number(key) / 10) * options.duration }
      }
      return null
  }
}
