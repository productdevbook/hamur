import {
  REASONS,
  clampMediaPlayerTime,
  clampMediaPlayerVolume,
  createMediaPlayerChangeDetails,
  createMediaPlayerReportDetails,
  fillMediaPlayerLabel,
  formatMediaPlayerPercent,
  getMediaPlayerCaptionsToggle,
  getMediaPlayerError,
  getMediaPlayerKeyAction,
  getMediaPlayerNextVolume,
  getMediaPlayerSpokenTime,
  getMediaPlayerTextTrackKey,
  isMediaPlayerCaptionKind,
  isMediaPlayerLive,
  isMediaPlayerSeekable,
} from '@hamur/ui-core'
import type {
  MediaPlayerActions,
  MediaPlayerChangeEventDetails,
  MediaPlayerChangeReason,
  MediaPlayerError,
  MediaPlayerLabels,
  MediaPlayerRootState,
  MediaPlayerTextTrack,
  MediaPlayerToggleKind,
} from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { LiveStatus } from './live-status'
import { matchesFocusVisible } from './popups/element'
import { Timeout } from './popups/timeout'

const HAVE_METADATA = 1
const NETWORK_IDLE = 1
const NETWORK_LOADING = 2
const ANNOUNCE_DELAY = 300
const FIELD_SELECTOR = 'textarea,select,[contenteditable=""],[contenteditable="true"]'
const LIST_SELECTOR = '[role^="menuitem"],[role="listbox"],[role="option"]'
const PRESSABLE_SELECTOR = 'button,a[href],[role="button"]'
const FOCUSABLE_SELECTOR = 'button,input,select,textarea,a[href],[tabindex],[contenteditable]'

const CONTROLS_MESSAGE =
  "Base UI: MediaPlayer.Media has the `controls` attribute. The browser's controls and " +
  "MediaPlayer's parts both show and both handle the keys. Remove `controls` from the media element."
const NO_MEDIA_MESSAGE =
  'Base UI: MediaPlayer.Root has no MediaPlayer.Media. The controls have no media element ' +
  'to act on and stay disabled. Render one MediaPlayer.Media inside MediaPlayer.Root.'
const TWO_MEDIA_MESSAGE =
  'Base UI: MediaPlayer.Root has more than one MediaPlayer.Media. Only the first is ' +
  'controlled, so the others play without the controls. Render one MediaPlayer.Media per ' +
  'MediaPlayer.Root.'

type Setting = 'volume' | 'muted' | 'playbackRate'
type SettingValue<S extends Setting> = S extends 'muted' ? boolean : number
type Callback<Value> =
  | ((value: Value, eventDetails: MediaPlayerChangeEventDetails) => void)
  | undefined

export interface MediaPlayerControllerParams {
  volume: number | undefined
  defaultVolume: number | undefined
  onVolumeChange: Callback<number>
  muted: boolean | undefined
  defaultMuted: boolean | undefined
  onMutedChange: Callback<boolean>
  playbackRate: number | undefined
  defaultPlaybackRate: number | undefined
  onPlaybackRateChange: Callback<number>
  textTrack: string | null | undefined
  defaultTextTrack: string | null | undefined
  onTextTrackChange: Callback<string | null>
  onTextTracksChange: Callback<readonly MediaPlayerTextTrack[]>
  onPlayingChange: Callback<boolean>
  onCurrentTimeChange: Callback<number>
  onFullscreenChange: Callback<boolean>
  onPictureInPictureChange: Callback<boolean>
  onDurationChange: Callback<number>
  onPlayError: ((error: unknown, eventDetails: MediaPlayerChangeEventDetails) => void) | undefined
  onError: Callback<MediaPlayerError>
  /** The seconds the media lasts, for one that does not say. */
  duration?: number | undefined
  defaultCurrentTime: number
  seekStep: number
  volumeStep: number
  keyboardShortcuts: boolean
  idleTimeout: number
  disabled: boolean
  locale: Intl.LocalesArgument | undefined
  labels: MediaPlayerLabels
}

export interface MediaPlayerSnapshot {
  /** False once mounted without a Media (row 64). */
  mediaPresent: boolean
  mediaKind: 'video' | 'audio' | null
  mounted: boolean
  paused: boolean
  ended: boolean
  currentTime: number
  duration: number
  buffered: ReadonlyArray<readonly [number, number]>
  seekableLength: number
  seeking: boolean
  waiting: boolean
  readyState: number
  hasSource: boolean
  error: MediaPlayerError | null
  volume: number
  muted: boolean
  playbackRate: number
  textTrack: string | null
  textTracks: readonly MediaPlayerTextTrack[]
  fullscreen: boolean
  pictureInPicture: boolean
  idle: boolean
  volumeAvailable: boolean
  pictureInPictureAvailable: boolean
  fullscreenAvailable: boolean
  /** The Seek's value during a drag, which `timeupdate` does not move (row 26). */
  dragValue: number | null
}

type MediaElement = HTMLMediaElement & {
  fastSeek?: (time: number) => void
  webkitEnterFullscreen?: () => void
  webkitExitFullscreen?: () => void
  requestPictureInPicture?: () => Promise<unknown>
  disablePictureInPicture?: boolean
}

type MediaDocument = Document & {
  pictureInPictureEnabled?: boolean
  pictureInPictureElement?: Element | null
  exitPictureInPicture?: () => Promise<void>
}

const volumeChecks = new WeakMap<Document, boolean>()

/** Row 29: whether `volume` can be set in this document (not on iOS); checked once. */
export function isMediaPlayerVolumeWritable(doc: Document) {
  let writable = volumeChecks.get(doc)
  if (writable === undefined) {
    const audio = doc.createElement('audio')
    try {
      audio.volume = 0.5
    } catch {
      // A setter that throws is a volume that cannot be set.
    }
    writable = audio.volume === 0.5
    volumeChecks.set(doc, writable)
  }
  return writable
}

function readSetting(media: HTMLMediaElement, name: Setting) {
  if (name === 'volume') {
    return media.volume
  }
  return name === 'muted' ? media.muted : media.playbackRate
}

function readRanges(ranges: TimeRanges | undefined) {
  const result: Array<readonly [number, number]> = []
  if (ranges) {
    for (let index = 0; index < ranges.length; index += 1) {
      result.push([ranges.start(index), ranges.end(index)])
    }
  }
  return result
}

function readTextTrackList(media: HTMLMediaElement | null) {
  const list = media?.textTracks
  return list != null && typeof list.addEventListener === 'function' ? list : null
}

function sameRanges(
  a: ReadonlyArray<readonly [number, number]>,
  b: ReadonlyArray<readonly [number, number]>,
) {
  return (
    a.length === b.length &&
    a.every((range, index) => range[0] === b[index][0] && range[1] === b[index][1])
  )
}

function sameTracks(a: readonly MediaPlayerTextTrack[], b: readonly MediaPlayerTextTrack[]) {
  return (
    a.length === b.length &&
    a.every(
      (track, index) =>
        track.id === b[index].id &&
        track.kind === b[index].kind &&
        track.label === b[index].label &&
        track.language === b[index].language,
    )
  )
}

function swallow() {}

/** Whether the controls act: a mounted Media with a source and no error (rows 15, 21). */
export function canMediaPlayerPlay(snapshot: MediaPlayerSnapshot) {
  return snapshot.mediaPresent && snapshot.hasSource && snapshot.error === null
}

/** Row 27 on the snapshot. */
export function isMediaPlayerSnapshotSeekable(snapshot: MediaPlayerSnapshot) {
  return snapshot.mediaPresent && isMediaPlayerSeekable(snapshot)
}

/** Row 14: a source is set, no metadata yet, no error. */
export function isMediaPlayerLoading(snapshot: MediaPlayerSnapshot) {
  return (
    snapshot.mounted &&
    snapshot.mediaPresent &&
    snapshot.hasSource &&
    snapshot.readyState < HAVE_METADATA &&
    snapshot.error === null
  )
}

export function getMediaPlayerRootState(
  snapshot: MediaPlayerSnapshot,
  disabled: boolean,
): MediaPlayerRootState {
  const playing = !snapshot.paused
  return {
    playing,
    paused: snapshot.paused,
    ended: snapshot.ended,
    loading: isMediaPlayerLoading(snapshot),
    waiting: snapshot.waiting,
    seeking: snapshot.seeking,
    error: snapshot.error,
    currentTime: snapshot.currentTime,
    duration: snapshot.duration,
    muted: snapshot.muted,
    volume: snapshot.volume,
    playbackRate: snapshot.playbackRate,
    textTrack: snapshot.textTrack,
    textTracks: snapshot.textTracks,
    fullscreen: snapshot.fullscreen,
    pictureInPicture: snapshot.pictureInPicture,
    idle: snapshot.idle && playing && !disabled,
    live: isMediaPlayerLive(snapshot.duration),
    disabled,
  }
}

export type MediaPlayerButtonKind = MediaPlayerToggleKind | 'seek'

/** Whether a button is disabled and whether its feature is unavailable (rows 15, 23, 29, 33, 37, 54). */
export function getMediaPlayerButtonAvailability(
  kind: MediaPlayerButtonKind,
  snapshot: MediaPlayerSnapshot,
  disabled: boolean,
) {
  let unavailable = false
  let off = false
  switch (kind) {
    case 'play':
      off = !canMediaPlayerPlay(snapshot)
      break
    case 'seek':
      off = !isMediaPlayerSnapshotSeekable(snapshot)
      break
    case 'mute':
      off = !snapshot.mediaPresent
      break
    case 'captions':
      unavailable = snapshot.mounted && snapshot.textTracks.length === 0
      break
    case 'pictureInPicture':
      unavailable = !snapshot.pictureInPictureAvailable
      break
    default:
      unavailable = !snapshot.fullscreenAvailable
  }
  return { disabled: disabled || off || unavailable, unavailable }
}

/** The Seek's Slider values (rows 25, 27). */
export function getMediaPlayerSeekValues(snapshot: MediaPlayerSnapshot) {
  const available = isMediaPlayerSnapshotSeekable(snapshot)
  const max = available ? snapshot.duration : 1
  const value = Math.min(max, snapshot.dragValue ?? (available ? snapshot.currentTime : 0))
  return { available, max, value, shownTime: snapshot.dragValue ?? snapshot.currentTime }
}

/** The Volume's Slider values (rows 28, 29). */
export function getMediaPlayerVolumeValues(snapshot: MediaPlayerSnapshot) {
  return {
    value: snapshot.muted ? 0 : snapshot.volume,
    unavailable: !snapshot.volumeAvailable,
    off: !snapshot.volumeAvailable || !snapshot.mediaPresent,
  }
}

/**
 * The Root's state, from the element (row 4): media listeners, settings and their write-backs,
 * the transport, text tracks, fullscreen and picture-in-picture, the shortcuts, idle, the status
 * region and the dev checks. Constructed with `getParams()`; `mount(root)` and `dispose()`.
 */
export class MediaPlayerController {
  readonly actions: MediaPlayerActions

  private snapshot: MediaPlayerSnapshot
  private readonly listeners = new Set<() => void>()
  private readonly liveStatus = new LiveStatus()
  private readonly idleTimeout = new Timeout()
  private readonly announceTimeout = new Timeout()
  private readonly medias = new Set<HTMLMediaElement>()
  private media: MediaElement | null = null
  private root: HTMLElement | null = null
  private rootAbort: AbortController | null = null
  private mediaAbort: AbortController | null = null
  private expected: Partial<Record<Setting, number | boolean>> = {}
  private expectedTrack: { value: string | null } | null = null
  private pendingDefaultTrack: { value: string | null } | null = null
  private playReason: MediaPlayerChangeReason | null = null
  private pauseReason: MediaPlayerChangeReason | null = null
  private seekReason: MediaPlayerChangeReason | null = null
  private fullscreenReason: MediaPlayerChangeReason | null = null
  private pictureInPictureReason: MediaPlayerChangeReason | null = null
  private announcePlayback = false
  private lastAudibleVolume: number | null = null
  private lastShownTrack: string | null = null
  private reportedTime: number
  private settingsRead = false
  private startApplied = false
  private checked = false
  private controlsHovered = false
  private lastDuration: number | undefined
  private lastIdleTimeout: number | undefined
  private lastDisabled: boolean | undefined

  constructor(private readonly getParams: () => MediaPlayerControllerParams) {
    const params = getParams()
    const volume = params.volume ?? params.defaultVolume
    this.reportedTime = params.defaultCurrentTime
    this.snapshot = {
      mediaPresent: true,
      mediaKind: null,
      mounted: false,
      paused: true,
      ended: false,
      currentTime: params.defaultCurrentTime,
      duration: this.resolveDuration(NaN),
      buffered: [],
      seekableLength: 0,
      seeking: false,
      waiting: false,
      readyState: 0,
      hasSource: true,
      error: null,
      volume: volume === undefined ? 1 : clampMediaPlayerVolume(volume),
      muted: params.muted ?? params.defaultMuted ?? false,
      playbackRate: params.playbackRate ?? params.defaultPlaybackRate ?? 1,
      textTrack: null,
      textTracks: [],
      fullscreen: false,
      pictureInPicture: false,
      idle: false,
      volumeAvailable: true,
      pictureInPictureAvailable: true,
      fullscreenAvailable: true,
      dragValue: null,
    }
    const action = REASONS.imperativeAction
    this.actions = {
      play: () => this.play(action),
      pause: () => this.pause(action),
      togglePlaying: () => this.togglePlaying(action),
      seek: (time) => this.seekTo(time, action),
      seekBy: (delta) => this.seekBy(delta, action),
      requestFullscreen: () => this.requestFullscreen(action),
      exitFullscreen: () => this.exitFullscreen(action),
      requestPictureInPicture: () => this.requestPictureInPicture(action),
      exitPictureInPicture: () => this.exitPictureInPicture(action),
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): MediaPlayerSnapshot => this.snapshot

  private get params() {
    return this.getParams()
  }

  private set(partial: Partial<MediaPlayerSnapshot>) {
    const current = this.snapshot
    let changed = false
    for (const key of Object.keys(partial) as Array<keyof MediaPlayerSnapshot>) {
      const next = partial[key]
      const same =
        key === 'buffered'
          ? sameRanges(current.buffered, next as MediaPlayerSnapshot['buffered'])
          : key === 'textTracks'
            ? sameTracks(current.textTracks, next as MediaPlayerSnapshot['textTracks'])
            : Object.is(current[key], next)
      if (!same) {
        changed = true
        break
      }
    }
    if (!changed) {
      return
    }
    this.snapshot = { ...current, ...partial }
    if (this.snapshot.textTrack != null) {
      this.lastShownTrack = this.snapshot.textTrack
    }
    this.listeners.forEach((listener) => listener())
  }

  // Parts

  /** Registers a Media element; the first one is the controlled one (row 64). */
  registerMedia(element: HTMLMediaElement | null) {
    if (!element) {
      return undefined
    }
    this.medias.add(element)
    if (!this.media) {
      this.media = element
      if (this.root) {
        this.attach()
      }
    }
    return () => {
      this.medias.delete(element)
      if (this.media === element) {
        this.detach()
        this.media = null
        this.settingsRead = false
        this.set({ mediaPresent: false })
      }
    }
  }

  /** The Controls: the pointer over them holds idle off (row 47). */
  registerControls(element: HTMLElement | null) {
    if (!element) {
      return undefined
    }
    const enter = () => this.setControlsHovered(true)
    const leave = () => this.setControlsHovered(false)
    element.addEventListener('pointerenter', enter)
    element.addEventListener('pointerleave', leave)
    return () => {
      element.removeEventListener('pointerenter', enter)
      element.removeEventListener('pointerleave', leave)
      this.controlsHovered = false
    }
  }

  setStatusElement(element: HTMLElement | null) {
    this.liveStatus.setStatusElement(element)
  }

  // Lifecycle

  mount(root: HTMLElement | null) {
    if (!root) {
      return
    }
    this.root = root
    const abort = new AbortController()
    this.rootAbort = abort
    const { signal } = abort
    const doc = ownerDocument(root)
    doc.addEventListener('fullscreenchange', () => this.handleFullscreenChange(), { signal })
    doc.addEventListener(
      'fullscreenerror',
      () => {
        this.fullscreenReason = null
      },
      { signal },
    )
    root.addEventListener('pointermove', () => this.handleActivity(), { signal })
    root.addEventListener('pointerdown', this.handlePointerDown, { signal })
    if (this.media) {
      this.attach()
    } else {
      this.set({ mediaPresent: false, mounted: true })
    }
    this.lastDuration = this.params.duration
    this.lastIdleTimeout = this.params.idleTimeout
    this.lastDisabled = this.params.disabled
    this.scheduleIdle()
  }

  dispose() {
    this.rootAbort?.abort()
    this.rootAbort = null
    this.detach()
    this.idleTimeout.clear()
    this.announceTimeout.clear()
    this.root = null
  }

  /** Dev checks of rows 3 and 64, once per Root, after the parts mounted. */
  check() {
    if (this.checked || !this.root || process.env.NODE_ENV === 'production') {
      return
    }
    this.checked = true
    if (this.medias.size === 0) {
      console.error(NO_MEDIA_MESSAGE)
    } else if (this.medias.size > 1) {
      console.error(TWO_MEDIA_MESSAGE)
    }
    if (this.media?.hasAttribute('controls')) {
      console.error(CONTROLS_MESSAGE)
    }
  }

  /** After every render: writes the controlled values the element does not have (row 7). */
  sync() {
    const params = this.params
    if (params.idleTimeout !== this.lastIdleTimeout || params.disabled !== this.lastDisabled) {
      this.lastIdleTimeout = params.idleTimeout
      this.lastDisabled = params.disabled
      this.scheduleIdle()
    }
    const media = this.media
    if (!media || !this.root) {
      return
    }
    if (params.duration !== this.lastDuration) {
      this.lastDuration = params.duration
      this.refresh()
    }
    if (params.volume !== undefined && media.volume !== clampMediaPlayerVolume(params.volume)) {
      this.write('volume', params.volume)
    }
    if (params.muted !== undefined && media.muted !== params.muted) {
      this.write('muted', params.muted)
    }
    if (params.playbackRate !== undefined && media.playbackRate !== params.playbackRate) {
      this.write('playbackRate', params.playbackRate)
    }
    if (params.textTrack !== undefined && params.textTrack !== this.readShownTrack()) {
      this.writeTrack(params.textTrack)
    }
  }

  private attach() {
    const media = this.media
    const root = this.root
    if (!media || !root) {
      return
    }
    this.detach()
    const abort = new AbortController()
    this.mediaAbort = abort
    const { signal } = abort
    const on = (target: EventTarget, type: string, handler: (event: Event) => void) =>
      target.addEventListener(type, handler, { signal })
    const refresh = () => this.refresh()

    on(media, 'play', this.handlePlay)
    on(media, 'pause', this.handlePause)
    for (const type of ['playing', 'canplay', 'seeked', 'emptied', 'pause']) {
      on(media, type, () => this.set({ waiting: false }))
    }
    on(media, 'waiting', () => this.set({ waiting: true }))
    on(media, 'seeking', refresh)
    on(media, 'seeked', () => {
      this.refresh()
      this.seekReason = null
    })
    on(media, 'timeupdate', this.handleTimeUpdate)
    on(media, 'durationchange', this.handleDurationChange)
    on(media, 'loadedmetadata', this.handleLoadedMetadata)
    for (const type of [
      'progress',
      'loadeddata',
      'canplaythrough',
      'ended',
      'loadstart',
      'emptied',
    ]) {
      on(media, type, refresh)
    }
    on(media, 'error', this.handleError)
    on(media, 'volumechange', (event) => {
      this.handleSettingEvent('volume', event)
      this.handleSettingEvent('muted', event)
    })
    on(media, 'ratechange', (event) => this.handleSettingEvent('playbackRate', event))
    on(media, 'enterpictureinpicture', (event) => this.handlePictureInPicture(true, event))
    on(media, 'leavepictureinpicture', (event) => this.handlePictureInPicture(false, event))
    on(media, 'webkitbeginfullscreen', () => this.handleFullscreenChange(true))
    on(media, 'webkitendfullscreen', () => this.handleFullscreenChange(false))
    const tracks = readTextTrackList(media)
    if (tracks) {
      on(tracks, 'change', this.handleTrackChange)
      on(tracks, 'addtrack', this.handleTrackList)
      on(tracks, 'removetrack', this.handleTrackList)
    }

    const doc = ownerDocument(media) as MediaDocument
    const isVideo = media.localName === 'video'
    this.set({
      mediaPresent: true,
      mediaKind: isVideo ? 'video' : 'audio',
      mounted: true,
      volumeAvailable: isMediaPlayerVolumeWritable(doc),
      pictureInPictureAvailable:
        isVideo &&
        doc.pictureInPictureEnabled === true &&
        typeof media.requestPictureInPicture === 'function' &&
        !media.disablePictureInPicture,
      fullscreenAvailable:
        typeof root.requestFullscreen === 'function' ||
        (isVideo && typeof media.webkitEnterFullscreen === 'function'),
    })

    const params = this.params
    const volume = params.volume ?? params.defaultVolume
    const muted = params.muted ?? params.defaultMuted
    const rate = params.playbackRate ?? params.defaultPlaybackRate
    if (volume !== undefined) {
      this.write('volume', volume)
    }
    if (muted !== undefined) {
      this.write('muted', muted)
    }
    if (rate !== undefined) {
      this.write('playbackRate', rate)
    }
    if (media.readyState >= HAVE_METADATA) this.handleLoadedMetadata()
    else this.refresh()
    this.readTracks()
    if (params.textTrack !== undefined) {
      this.writeTrack(params.textTrack)
    } else if (params.defaultTextTrack !== undefined) {
      this.pendingDefaultTrack = { value: params.defaultTextTrack }
      this.applyPendingDefaultTrack()
    }
  }

  /** The element's duration, else the `duration` the app gave: a recorded file may have none. */
  private resolveDuration(own: number) {
    const { duration } = this.params
    return !Number.isFinite(own) && duration !== undefined && duration > 0 ? duration : own
  }

  private detach() {
    this.mediaAbort?.abort()
    this.mediaAbort = null
  }

  private refresh() {
    const media = this.media
    if (!media) {
      return
    }
    this.set({
      paused: media.paused,
      ended: media.ended,
      currentTime: media.currentTime,
      duration: this.resolveDuration(media.duration),
      buffered: readRanges(media.buffered),
      seekableLength: media.seekable?.length ?? 0,
      seeking: media.seeking,
      readyState: media.readyState,
      hasSource:
        media.currentSrc !== '' ||
        media.networkState === NETWORK_IDLE ||
        media.networkState === NETWORK_LOADING,
      error: getMediaPlayerError(media.error?.code),
    })
    if (!this.settingsRead) {
      this.settingsRead = true
      this.set({ volume: media.volume, muted: media.muted, playbackRate: media.playbackRate })
      this.noteVolume(media.volume)
    }
  }

  // Settings (rows 5 to 7, 22, 28, 50)

  private noteVolume(volume: number) {
    if (volume > 0) {
      this.lastAudibleVolume = volume
    }
  }

  private write<S extends Setting>(name: S, value: SettingValue<S>) {
    const media = this.media
    if (!media) {
      return
    }
    if (name === 'volume') {
      const next = clampMediaPlayerVolume(Number(value))
      if (media.volume !== next) {
        this.expected.volume = next
        try {
          media.volume = next
        } catch {
          // The value is clamped; a setter that still throws leaves the volume as it was.
        }
      }
      this.set({ volume: media.volume })
      this.noteVolume(media.volume)
      return
    }
    if (name === 'muted') {
      if (media.muted !== value) {
        this.expected.muted = value
        media.muted = value as boolean
      }
      this.set({ muted: media.muted })
      return
    }
    try {
      if (media.playbackRate !== value) {
        this.expected.playbackRate = value
        media.playbackRate = value as number
      }
      media.defaultPlaybackRate = value as number
    } catch {
      delete this.expected.playbackRate
      if (process.env.NODE_ENV !== 'production') {
        console.error(
          `Base UI: MediaPlayer could not set playbackRate to ${value}. The media element does ` +
            'not support that rate, so the rate stays as it was. Pass a rate the browser supports.',
        )
      }
    }
    this.set({ playbackRate: media.playbackRate })
  }

  private getCallback<S extends Setting>(name: S): Callback<SettingValue<S>> {
    const params = this.params
    if (name === 'volume') {
      return params.onVolumeChange as Callback<SettingValue<S>>
    }
    if (name === 'muted') {
      return params.onMutedChange as Callback<SettingValue<S>>
    }
    return params.onPlaybackRateChange as Callback<SettingValue<S>>
  }

  private handleSettingEvent(name: Setting, event: Event) {
    const media = this.media
    if (!media) {
      return
    }
    const current = readSetting(media, name)
    const previous = this.snapshot[name]
    if (Object.is(current, previous)) {
      if (this.expected[name] === current) {
        delete this.expected[name]
      }
      return
    }
    if (name in this.expected && this.expected[name] === current) {
      delete this.expected[name]
      this.set({ [name]: current })
      return
    }
    const details = createMediaPlayerChangeDetails(REASONS.media, event)
    this.getCallback(name)?.(current as never, details)
    if (details.isCanceled) {
      this.write(name, previous as never)
      return
    }
    this.set({ [name]: current })
    if (name === 'volume') {
      this.noteVolume(current as number)
    }
  }

  private isControlled(name: Setting) {
    return this.params[name] !== undefined
  }

  /** A part's or a shortcut's change: the callback first, then the write unless canceled (row 6). */
  private requestSetting<S extends Setting>(
    name: S,
    value: SettingValue<S>,
    reason: MediaPlayerChangeReason,
    event?: Event,
  ) {
    const details = createMediaPlayerChangeDetails(reason, event)
    this.getCallback(name)?.(value, details)
    if (details.isCanceled) {
      return false
    }
    if (!this.isControlled(name)) {
      this.write(name, value)
    }
    return true
  }

  toggleMuted(reason: MediaPlayerChangeReason, event?: Event) {
    const muted = !this.snapshot.muted
    if (!this.requestSetting('muted', muted, reason, event)) {
      return
    }
    if (!muted && this.snapshot.volume === 0) {
      this.requestSetting('volume', this.lastAudibleVolume ?? 1, reason, event)
    }
    if (reason === REASONS.keyboard) {
      const labels = this.params.labels
      this.announce(muted ? labels.muted : labels.unmuted)
    }
  }

  /** The Volume's change: above 0 unmutes, 0 leaves `muted` as it is (row 28). */
  changeVolume(value: number, reason: MediaPlayerChangeReason, event?: Event) {
    if (value > 0 && this.snapshot.muted) {
      this.requestSetting('muted', false, reason, event)
    }
    this.requestSetting('volume', value, reason, event)
  }

  // Transport (rows 8, 9, 11, 13)

  play(reason: MediaPlayerChangeReason, event?: Event): Promise<void> {
    const media = this.media
    if (!media) {
      return Promise.resolve()
    }
    this.playReason = reason
    const promise = media.play() ?? Promise.resolve()
    promise.catch((error: unknown) => {
      this.playReason = null
      if ((error as { name?: string } | null)?.name !== 'AbortError') {
        this.params.onPlayError?.(error, createMediaPlayerReportDetails(reason, event))
      }
    })
    return promise
  }

  pause(reason: MediaPlayerChangeReason) {
    const media = this.media
    if (!media || media.paused) {
      return
    }
    this.pauseReason = reason
    media.pause()
  }

  togglePlaying(reason: MediaPlayerChangeReason, event?: Event): Promise<void> {
    if (reason === REASONS.keyboard) {
      this.announcePlayback = true
    }
    if (this.media?.paused ?? true) {
      return this.play(reason, event)
    }
    this.pause(reason)
    return Promise.resolve()
  }

  private handlePlay = (event: Event) => {
    this.refresh()
    const reason = this.playReason ?? REASONS.media
    this.playReason = null
    this.params.onPlayingChange?.(true, createMediaPlayerReportDetails(reason, event))
    if (this.announcePlayback) {
      this.announcePlayback = false
      this.announce(this.params.labels.playing)
    }
    this.scheduleIdle()
  }

  private handlePause = (event: Event) => {
    this.refresh()
    const reason = this.pauseReason ?? REASONS.media
    this.pauseReason = null
    this.params.onPlayingChange?.(false, createMediaPlayerReportDetails(reason, event))
    if (this.announcePlayback) {
      this.announcePlayback = false
      this.announce(this.params.labels.paused)
    }
    this.scheduleIdle()
  }

  private handleTimeUpdate = (event: Event) => {
    const before = this.reportedTime
    this.refresh()
    const time = this.media?.currentTime ?? 0
    this.reportedTime = time
    if (!Object.is(before, time)) {
      this.params.onCurrentTimeChange?.(
        time,
        createMediaPlayerReportDetails(this.seekReason ?? REASONS.media, event),
      )
    }
  }

  private handleDurationChange = (event: Event) => {
    const duration = this.resolveDuration(this.media?.duration ?? NaN)
    const changed = !Object.is(duration, this.snapshot.duration)
    this.refresh()
    if (changed && !Number.isNaN(duration)) {
      this.params.onDurationChange?.(duration, createMediaPlayerReportDetails(REASONS.media, event))
    }
  }

  /** Row 10: `defaultCurrentTime` once, at the first `loadedmetadata`. */
  private handleLoadedMetadata = () => {
    this.refresh()
    const media = this.media
    if (!media || this.startApplied) {
      return
    }
    this.startApplied = true
    const start = this.params.defaultCurrentTime
    if (start > 0) {
      const duration = this.resolveDuration(media.duration)
      media.currentTime = clampMediaPlayerTime(start, Number.isFinite(duration) ? duration : start)
      this.refresh()
    }
  }

  private handleError = (event: Event) => {
    this.refresh()
    const error = this.snapshot.error
    if (error) {
      this.params.onError?.(error, createMediaPlayerReportDetails(REASONS.media, event))
    }
  }

  /** Row 26: `fastSeek` for a change in progress where it exists, `currentTime` otherwise. */
  seekTo(time: number, reason: MediaPlayerChangeReason, fast = false) {
    const media = this.media
    if (!media || !isMediaPlayerSnapshotSeekable(this.snapshot)) {
      return
    }
    const target = clampMediaPlayerTime(time, this.snapshot.duration)
    this.seekReason = reason
    if (fast && typeof media.fastSeek === 'function') {
      media.fastSeek(target)
    } else {
      media.currentTime = target
    }
  }

  seekBy(delta: number, reason: MediaPlayerChangeReason) {
    if (this.media) {
      this.seekTo(this.media.currentTime + delta, reason)
    }
  }

  /** The Seek's change: a drag or a track press holds the thumb (row 26). */
  changeSeek(value: number, reason: MediaPlayerChangeReason) {
    if (reason === REASONS.drag || reason === REASONS.trackPress) {
      this.set({ dragValue: value })
    }
    this.seekTo(value, reason, true)
  }

  /** The Seek's commit sets `currentTime` exactly and releases the thumb. */
  commitSeek(value: number, reason: MediaPlayerChangeReason) {
    this.set({ dragValue: null })
    this.seekTo(value, reason)
  }

  // Text tracks (rows 34 to 37)

  private readCaptionTracks() {
    const list = readTextTrackList(this.media)
    const result: Array<{ track: TextTrack; key: string }> = []
    if (!list) {
      return result
    }
    for (let index = 0; index < list.length; index += 1) {
      const track = list[index]
      if (isMediaPlayerCaptionKind(track.kind)) {
        result.push({ track, key: getMediaPlayerTextTrackKey(track.id, index) })
      }
    }
    return result
  }

  private readShownTrack() {
    return this.readCaptionTracks().find(({ track }) => track.mode === 'showing')?.key ?? null
  }

  private readTracks() {
    const tracks: MediaPlayerTextTrack[] = this.readCaptionTracks().map(({ track, key }) => ({
      id: key,
      kind: track.kind as MediaPlayerTextTrack['kind'],
      label: track.label,
      language: track.language,
    }))
    this.set({ textTracks: tracks, textTrack: this.readShownTrack() })
    this.params.onTextTracksChange?.(tracks, createMediaPlayerReportDetails(REASONS.none))
  }

  private writeTrack(value: string | null) {
    const tracks = this.readCaptionTracks()
    if (value !== null && !tracks.some(({ key }) => key === value)) {
      return
    }
    this.expectedTrack = { value }
    for (const { track, key } of tracks) {
      track.mode = key === value ? 'showing' : 'disabled'
    }
    this.set({ textTrack: this.readShownTrack() })
  }

  private applyPendingDefaultTrack() {
    const pending = this.pendingDefaultTrack
    if (
      pending &&
      (pending.value === null || this.readCaptionTracks().some(({ key }) => key === pending.value))
    ) {
      this.pendingDefaultTrack = null
      this.writeTrack(pending.value)
    }
  }

  private handleTrackList = () => {
    this.readTracks()
    this.applyPendingDefaultTrack()
    const controlled = this.params.textTrack
    if (controlled !== undefined) {
      this.writeTrack(controlled)
    }
  }

  private handleTrackChange = (event: Event) => {
    const current = this.readShownTrack()
    const expected = this.expectedTrack
    this.expectedTrack = null
    if (expected && expected.value === current) {
      this.set({ textTrack: current })
      return
    }
    const previous = this.snapshot.textTrack
    if (current === previous) {
      return
    }
    const details = createMediaPlayerChangeDetails(REASONS.media, event)
    this.params.onTextTrackChange?.(current, details)
    if (details.isCanceled) {
      this.writeTrack(previous)
      return
    }
    this.set({ textTrack: current })
  }

  /** A track chosen by a part or an app's menu: the callback first, then the modes (row 6). */
  changeTextTrack(value: string | null, reason: MediaPlayerChangeReason, event?: Event) {
    const details = createMediaPlayerChangeDetails(reason, event)
    this.params.onTextTrackChange?.(value, details)
    if (details.isCanceled) {
      return false
    }
    if (this.params.textTrack === undefined) {
      this.writeTrack(value)
    }
    return true
  }

  toggleCaptions(reason: MediaPlayerChangeReason, event?: Event) {
    const next = getMediaPlayerCaptionsToggle(
      this.snapshot.textTracks,
      this.snapshot.textTrack,
      this.lastShownTrack,
    )
    if (this.changeTextTrack(next, reason, event) && reason === REASONS.keyboard) {
      const labels = this.params.labels
      this.announce(next ? labels.captionsOn : labels.captionsOff)
    }
  }

  // Fullscreen and picture-in-picture (rows 30, 31, 33)

  private handleFullscreenChange(webkit?: boolean) {
    const root = this.root
    const element = root ? ownerDocument(root).fullscreenElement : null
    const fullscreen = webkit ?? (element != null && (element === root || element === this.media))
    if (fullscreen === this.snapshot.fullscreen) {
      return
    }
    const reason = this.fullscreenReason ?? REASONS.media
    this.fullscreenReason = null
    this.set({ fullscreen })
    this.params.onFullscreenChange?.(fullscreen, createMediaPlayerReportDetails(reason))
    if (reason === REASONS.keyboard) {
      const labels = this.params.labels
      this.announce(fullscreen ? labels.fullscreen : labels.exitFullscreen)
    }
  }

  requestFullscreen(reason: MediaPlayerChangeReason): Promise<void> {
    const root = this.root
    if (!root) {
      return Promise.resolve()
    }
    this.fullscreenReason = reason
    if (typeof root.requestFullscreen === 'function') {
      const promise = root.requestFullscreen()
      promise.catch(() => {
        this.fullscreenReason = null
      })
      return promise
    }
    const media = this.media
    if (media?.localName === 'video' && typeof media.webkitEnterFullscreen === 'function') {
      media.webkitEnterFullscreen()
    }
    return Promise.resolve()
  }

  exitFullscreen(reason: MediaPlayerChangeReason): Promise<void> {
    const root = this.root
    const media = this.media
    this.fullscreenReason = reason
    const doc = root ? ownerDocument(root) : null
    const element = doc?.fullscreenElement
    if (doc && element && (element === root || element === media)) {
      const promise = doc.exitFullscreen()
      promise.catch(swallow)
      return promise
    }
    if (media && typeof media.webkitExitFullscreen === 'function') {
      media.webkitExitFullscreen()
    }
    return Promise.resolve()
  }

  toggleFullscreen(reason: MediaPlayerChangeReason) {
    return this.snapshot.fullscreen ? this.exitFullscreen(reason) : this.requestFullscreen(reason)
  }

  private handlePictureInPicture(active: boolean, event: Event) {
    if (active === this.snapshot.pictureInPicture) {
      return
    }
    const reason = this.pictureInPictureReason ?? REASONS.media
    this.pictureInPictureReason = null
    this.set({ pictureInPicture: active })
    this.params.onPictureInPictureChange?.(active, createMediaPlayerReportDetails(reason, event))
  }

  requestPictureInPicture(reason: MediaPlayerChangeReason): Promise<void> {
    const media = this.media
    if (!media || typeof media.requestPictureInPicture !== 'function') {
      return Promise.resolve()
    }
    this.pictureInPictureReason = reason
    const promise = media.requestPictureInPicture().then(swallow)
    promise.catch(() => {
      this.pictureInPictureReason = null
    })
    return promise
  }

  exitPictureInPicture(reason: MediaPlayerChangeReason): Promise<void> {
    const media = this.media
    const doc = media ? (ownerDocument(media) as MediaDocument) : null
    if (!doc || !media || doc.pictureInPictureElement !== media || !doc.exitPictureInPicture) {
      return Promise.resolve()
    }
    this.pictureInPictureReason = reason
    const promise = doc.exitPictureInPicture()
    promise.catch(swallow)
    return promise
  }

  togglePictureInPicture(reason: MediaPlayerChangeReason) {
    return this.snapshot.pictureInPicture
      ? this.exitPictureInPicture(reason)
      : this.requestPictureInPicture(reason)
  }

  /** A button's press (rows 21 to 23, 30, 33, 37), synchronous so the activation counts. */
  press(kind: MediaPlayerButtonKind, event: Event | undefined, amount = 0) {
    const reason = REASONS.triggerPress
    switch (kind) {
      case 'play':
        this.togglePlaying(reason, event).catch(swallow)
        break
      case 'seek':
        this.seekBy(amount, reason)
        break
      case 'mute':
        this.toggleMuted(reason, event)
        break
      case 'captions':
        this.toggleCaptions(reason, event)
        break
      case 'pictureInPicture':
        this.togglePictureInPicture(reason).catch(swallow)
        break
      default:
        this.toggleFullscreen(reason).catch(swallow)
    }
  }

  // Keyboard (rows 44, 45)

  private isKeyTargetIgnored(target: Element, key: string) {
    if (closest(target, FIELD_SELECTOR) || target.localName === 'input') {
      return true
    }
    if (closest(target, LIST_SELECTOR)) {
      return true
    }
    if (target === this.media && target.hasAttribute('controls')) {
      return true
    }
    return (key === ' ' || key === 'Enter') && closest(target, PRESSABLE_SELECTOR) != null
  }

  handleKeyDown(event: KeyboardEvent) {
    this.handleActivity()
    const params = this.params
    if (params.disabled || !params.keyboardShortcuts) {
      return
    }
    const snapshot = this.snapshot
    const action = getMediaPlayerKeyAction(event, {
      seekStep: params.seekStep,
      volumeStep: params.volumeStep,
      duration: snapshot.duration,
    })
    const target = getTarget(event) as Element | null
    if (!action || !target || target.nodeType !== 1 || this.isKeyTargetIgnored(target, event.key)) {
      return
    }
    const reason = REASONS.keyboard
    switch (action.type) {
      case 'toggle-playing':
        if (!canMediaPlayerPlay(snapshot) || !this.media) {
          return
        }
        this.togglePlaying(reason, event).catch(swallow)
        break
      case 'toggle-muted':
        if (!this.media) {
          return
        }
        this.toggleMuted(reason, event)
        break
      case 'toggle-fullscreen':
        if (!snapshot.fullscreenAvailable) {
          return
        }
        this.toggleFullscreen(reason).catch(swallow)
        break
      case 'toggle-captions':
        if (snapshot.textTracks.length === 0) {
          return
        }
        this.toggleCaptions(reason, event)
        break
      case 'volume-by':
        if (!snapshot.volumeAvailable || !this.media) {
          return
        }
        this.changeVolume(
          getMediaPlayerNextVolume(snapshot.volume, snapshot.muted, action.value),
          reason,
          event,
        )
        this.announceLater(() =>
          fillMediaPlayerLabel(this.params.labels.volumeValue, {
            value: formatMediaPlayerPercent(this.snapshot.volume, this.params.locale),
          }),
        )
        break
      default:
        if (!isMediaPlayerSnapshotSeekable(snapshot)) {
          return
        }
        if (action.type === 'seek-by') {
          this.seekBy(action.value, reason)
        } else {
          this.seekTo(action.value, reason)
        }
        this.announceLater(() =>
          fillMediaPlayerLabel(this.params.labels.seekedTo, {
            time: getMediaPlayerSpokenTime(
              Math.floor(this.media?.currentTime ?? 0),
              this.params.locale,
            ),
          }),
        )
    }
    event.preventDefault()
  }

  // Status region (row 48)

  private announce(text: string) {
    this.announceTimeout.clear()
    this.liveStatus.announce(text)
  }

  private announceLater(getText: () => string) {
    this.announceTimeout.start(ANNOUNCE_DELAY, () => this.liveStatus.announce(getText()))
  }

  // Focus and idle (rows 17, 47)

  private handlePointerDown = (event: PointerEvent) => {
    const root = this.root
    const target = getTarget(event) as Element | null
    if (!root || !target || target.nodeType !== 1) {
      return
    }
    if (contains(root, activeElement(ownerDocument(root)))) {
      return
    }
    const focusable = closest(target, FOCUSABLE_SELECTOR)
    if (focusable && focusable !== root && contains(root, focusable)) {
      return
    }
    root.focus({ preventScroll: true })
  }

  private handleActivity() {
    if (this.snapshot.idle) {
      this.set({ idle: false })
    }
    this.scheduleIdle()
  }

  private setControlsHovered(hovered: boolean) {
    this.controlsHovered = hovered
    this.handleActivity()
  }

  private scheduleIdle() {
    this.idleTimeout.clear()
    const params = this.params
    if (params.idleTimeout <= 0 || params.disabled || this.snapshot.paused || !this.root) {
      if (this.snapshot.idle) {
        this.set({ idle: false })
      }
      return
    }
    this.idleTimeout.start(params.idleTimeout, () => {
      if (this.snapshot.paused || this.params.disabled) {
        return
      }
      if (this.isIdleHeld()) {
        this.scheduleIdle()
        return
      }
      this.set({ idle: true })
    })
  }

  private isIdleHeld() {
    const root = this.root
    if (!root || this.controlsHovered) {
      return true
    }
    const focused = activeElement(ownerDocument(root))
    if (focused && focused !== root && contains(root, focused) && matchesFocusVisible(focused)) {
      return true
    }
    return root.querySelector('[aria-expanded="true"]') != null
  }
}
