import * as React from 'react'
import * as MediaPlayerModule from '@base-ui/react/media-player'
import { Menu } from '@base-ui/react/menu'
import { afterEach, beforeEach, onTestFinished, vi } from 'vitest'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

export { renderedAttributeNames } from '../neutral/hydration'

/**
 * Shared by the Media Player suite. Upstream has no media player: decision 64
 * (`docs/design/log/media-player.md`: the 69 rows, the API and the neutral suite plan) is the spec.
 *
 * The module is read through its namespace: an adapter without the port gets the unported stub,
 * which has no `MediaPlayer`, and the suite skips (`ported`) instead of failing to link.
 *
 * jsdom cannot play media and a test browser plays nothing the suite can time, so the media
 * element is faked (`useFakeMedia`): `HTMLMediaElement`, `HTMLVideoElement`, `Element` and the
 * document get the media, Fullscreen and Picture-in-Picture members the component reads and
 * calls, backed by a state per element, and the tests drive that state as the browser would
 * (`media.fake.load()`, `.advance()`, `.end()`, ...). Events are dispatched in the HTML Living
 * Standard's order (play, then playing; seeking, timeupdate, seeked; timeupdate, pause, ended),
 * each in a queued microtask standing for the spec's media element task. Every member the
 * component calls is logged with the type of the event being dispatched at that moment
 * (`during`), so a test can tell a call made inside a press from one made later. The browser's own
 * (trusted) media events, from the `src` the fixtures set, are stopped at the window.
 *
 * Elements are found by `data-testid`: `root`, `media`, `controls`, `play`, `seek-back` (amount
 * -10), `seek-forward`, `seek`, `seek-control`, `seek-track`, `seek-buffered`, `seek-indicator`,
 * `seek-thumb`, `time-current`, `time-duration`, `time-remaining`, `mute`, `volume`,
 * `volume-control`, `volume-track`, `volume-indicator`, `volume-thumb`, `captions`, `pip`,
 * `fullscreen`, `error`; `TwoPlayers` suffixes the second player's with `-2`. The status region is
 * the Root's last element child.
 */
export const MediaPlayer = (MediaPlayerModule as any).MediaPlayer
export const ported = MediaPlayer != null

// ---------------------------------------------------------------------------------------------
// The fake media element

const HAVE_NOTHING = 0
const HAVE_METADATA = 1
const HAVE_CURRENT_DATA = 2
const HAVE_FUTURE_DATA = 3
const HAVE_ENOUGH_DATA = 4
const NETWORK_EMPTY = 0
const NETWORK_IDLE = 1
const NETWORK_LOADING = 2
const NETWORK_NO_SOURCE = 3

export const MEDIA_ERR = { aborted: 1, network: 2, decode: 3, unsupported: 4 } as const

const MEDIA_EVENTS = [
  'abort',
  'canplay',
  'canplaythrough',
  'durationchange',
  'emptied',
  'ended',
  'error',
  'loadeddata',
  'loadedmetadata',
  'loadstart',
  'pause',
  'play',
  'playing',
  'progress',
  'ratechange',
  'resize',
  'seeked',
  'seeking',
  'stalled',
  'suspend',
  'timeupdate',
  'volumechange',
  'waiting',
  'enterpictureinpicture',
  'leavepictureinpicture',
]

const ACTIVATION_EVENTS = ['click', 'keydown', 'keyup', 'pointerdown', 'pointerup', 'mouseup']

export interface FakeCall {
  /** The member: `play`, `pause`, `fastSeek`, `currentTime`, `volume`, `muted`, ... */
  name: string
  value?: unknown
  /** The event being dispatched when the call was made, `null` outside any. */
  during: string | null
  target: EventTarget
}

export interface FakeMediaOptions {
  /** `HTMLMediaElement.prototype.fastSeek` exists. Default `false` (Chromium has none). */
  fastSeek: boolean
  /** Setting `volume` changes it. `false` is iOS: the setter does nothing, the getter says 1. */
  volumeWritable: boolean
  /** The `volume` a new element starts with (a volume the browser remembered). */
  initialVolume: number
  /** `Element.prototype.requestFullscreen` exists. `false` is iPhone Safari. */
  requestFullscreen: boolean
  /** `HTMLVideoElement.prototype.webkitEnterFullscreen` exists. */
  webkitEnterFullscreen: boolean
  /** `requestFullscreen()` is granted, or denied with `fullscreenerror` and a rejection. */
  fullscreenAllowed: boolean
  /** `document.pictureInPictureEnabled`. */
  pictureInPictureEnabled: boolean
  /** Rates the `playbackRate` setter rejects with `NotSupportedError`. */
  unsupportedRates: number[]
  /** Seeks wait for `completeSeek()` after `seeking`. */
  holdSeeks: boolean
}

const DEFAULT_OPTIONS: FakeMediaOptions = {
  fastSeek: false,
  volumeWritable: true,
  initialVolume: 1,
  requestFullscreen: true,
  webkitEnterFullscreen: false,
  fullscreenAllowed: true,
  pictureInPictureEnabled: true,
  unsupportedRates: [],
  holdSeeks: false,
}

class FakeTimeRanges {
  constructor(private readonly ranges: Array<[number, number]>) {}

  get length() {
    return this.ranges.length
  }

  start(index: number) {
    return this.at(index)[0]
  }

  end(index: number) {
    return this.at(index)[1]
  }

  private at(index: number) {
    const range = this.ranges[index]
    if (!range) {
      throw new DOMException('Index out of range', 'IndexSizeError')
    }
    return range
  }
}

const TRACK_MODES = ['disabled', 'hidden', 'showing']
const TRACK_KINDS = ['subtitles', 'captions', 'descriptions', 'chapters', 'metadata']

class FakeTextTrack extends EventTarget {
  private currentMode = 'disabled'

  constructor(
    private readonly list: FakeTextTrackList,
    readonly element: HTMLElement,
  ) {
    super()
  }

  get id() {
    return this.element.getAttribute('id') ?? ''
  }

  get kind() {
    const kind = this.element.getAttribute('kind')
    if (kind == null) {
      return 'subtitles'
    }
    return TRACK_KINDS.includes(kind.toLowerCase()) ? kind.toLowerCase() : 'metadata'
  }

  get label() {
    return this.element.getAttribute('label') ?? ''
  }

  get language() {
    return this.element.getAttribute('srclang') ?? ''
  }

  get cues() {
    return null
  }

  get activeCues() {
    return null
  }

  get mode() {
    return this.currentMode
  }

  set mode(mode: string) {
    if (!TRACK_MODES.includes(mode) || mode === this.currentMode) {
      return
    }
    this.currentMode = mode
    this.list.media.log('track.mode', `${this.id || this.label}:${mode}`, this)
    this.list.notifyChange()
  }

  /** Sets the mode as the browser does on load, without a `change` event. */
  initMode(mode: string) {
    this.currentMode = mode
  }
}

class FakeTextTrackList extends EventTarget {
  private tracks: FakeTextTrack[] = []
  private changePending = false

  constructor(readonly media: FakeMedia) {
    super()
    this.sync(false)
    const observer = new MutationObserver(() => this.sync(true))
    observer.observe(media.element, { childList: true, subtree: true, attributes: true })
    media.environment.cleanups.push(() => observer.disconnect())
  }

  get length() {
    return this.tracks.length
  }

  getTrackById(id: string) {
    return this.tracks.find((track) => track.id === id) ?? null
  }

  [Symbol.iterator]() {
    return this.tracks[Symbol.iterator]()
  }

  notifyChange() {
    if (this.changePending) {
      return
    }
    this.changePending = true
    this.media.environment.queue(() => {
      this.changePending = false
      this.dispatchEvent(new Event('change'))
    })
  }

  private sync(notify: boolean) {
    const elements = Array.from(this.media.element.querySelectorAll('track')) as HTMLElement[]
    const removed = this.tracks.filter((track) => !elements.includes(track.element))
    const next = elements.map(
      (element) => this.tracks.find((track) => track.element === element) ?? this.create(element),
    )
    const added = next.filter((track) => !this.tracks.includes(track))
    for (let index = 0; index < Math.max(this.tracks.length, next.length); index += 1) {
      delete (this as any)[index]
    }
    this.tracks = next
    next.forEach((track, index) => {
      Object.defineProperty(this, index, { value: track, configurable: true, enumerable: true })
    })
    if (!notify) {
      return
    }
    for (const track of added) {
      this.media.environment.queue(() => this.dispatchEvent(trackEvent('addtrack', track)))
    }
    for (const track of removed) {
      this.media.environment.queue(() => this.dispatchEvent(trackEvent('removetrack', track)))
    }
  }

  private create(element: HTMLElement) {
    const track = new FakeTextTrack(this, element)
    if (element.hasAttribute('default')) {
      const shownAlready = this.tracks.some((other) => other.mode === 'showing')
      if (track.kind === 'captions' || track.kind === 'subtitles') {
        track.initMode(shownAlready ? 'disabled' : 'showing')
      } else {
        track.initMode('hidden')
      }
    }
    return track
  }
}

function trackEvent(type: string, track: FakeTextTrack) {
  const event = new Event(type)
  Object.defineProperty(event, 'track', { value: track })
  return event
}

interface PendingPlay {
  resolve: () => void
  reject: (error: unknown) => void
}

export interface LoadOptions {
  duration?: number
  /** The seekable ranges; `[[0, duration]]` for a finite duration, none for `Infinity`. */
  seekable?: Array<[number, number]>
  buffered?: Array<[number, number]>
  /** The ready state reached; `HAVE_ENOUGH_DATA` by default. */
  readyState?: number
}

/** The state and the browser side of one faked media element. */
export class FakeMedia {
  paused = true
  ended = false
  time = 0
  duration = NaN
  buffered: Array<[number, number]> = []
  seekable: Array<[number, number]> = []
  seeking = false
  readyState = HAVE_NOTHING
  explicitNetworkState: number | null = null
  error: { code: number; message: string } | null = null
  volume: number
  muted: boolean
  rate = 1
  defaultRate = 1
  textTracks: FakeTextTrackList | null = null
  /** The next `play()` calls wait for `releasePlay()` or `rejectPlay()`. */
  holdPlay = false
  /** The next `play()` is rejected with this `DOMException` name, paused unchanged. */
  playError: string | null = null
  private pendingPlays: PendingPlay[] = []
  private heldPlays: PendingPlay[] = []
  private seekGeneration = 0
  private heldSeek: (() => void) | null = null
  pictureInPicture = false
  webkitFullscreen = false

  constructor(
    readonly element: HTMLMediaElement,
    readonly environment: FakeMediaEnvironment,
  ) {
    this.volume = environment.options.initialVolume
    this.muted = element.hasAttribute('muted')
    if (this.sourceAttribute() !== '') {
      // The resource selection algorithm: no source chosen yet, then `loadstart` in a task.
      this.explicitNetworkState = NETWORK_NO_SOURCE
      this.queue(() => this.selectSource())
    }
  }

  private selected = false

  get networkState() {
    if (this.explicitNetworkState != null) {
      return this.explicitNetworkState
    }
    return NETWORK_EMPTY
  }

  get currentSrc() {
    return this.selected ? this.sourceAttribute() : ''
  }

  private sourceAttribute() {
    const src = this.element.getAttribute('src')
    if (src) {
      return src
    }
    return this.element.querySelector('source')?.getAttribute('src') ?? ''
  }

  private selectSource() {
    if (this.selected) {
      return
    }
    this.selected = true
    this.explicitNetworkState = NETWORK_LOADING
    this.fire('loadstart')
  }

  get calls() {
    return this.environment.calls.filter((call) => call.target === this.element)
  }

  /** The calls of `name`, each `{ value, during }`. */
  callsOf(name: string) {
    return this.calls.filter((call) => call.name === name)
  }

  log(name: string, value: unknown, target: EventTarget = this.element) {
    this.environment.calls.push({ name, value, during: this.environment.activeEvent, target })
  }

  fire(type: string) {
    this.element.dispatchEvent(new Event(type))
  }

  private queue(task: () => void) {
    this.environment.queue(task)
  }

  // The element's API, as the prototype members call it.

  play(): Promise<void> {
    this.log('play', undefined)
    if (this.error?.code === MEDIA_ERR.unsupported) {
      return Promise.reject(new DOMException('The source is not supported.', 'NotSupportedError'))
    }
    if (this.playError) {
      const name = this.playError
      this.playError = null
      return Promise.reject(new DOMException(`play() failed: ${name}`, name))
    }
    return new Promise<void>((resolve, reject) => {
      const pending = { resolve, reject }
      if (this.holdPlay) {
        this.heldPlays.push(pending)
        return
      }
      this.startPlaying(pending)
    })
  }

  pause() {
    this.log('pause', undefined)
    this.internalPause()
  }

  setCurrentTime(value: number, member = 'currentTime') {
    this.log(member, value)
    this.seek(value)
  }

  setVolume(value: number) {
    this.log('volume', value)
    if (!this.environment.options.volumeWritable) {
      return
    }
    if (!(value >= 0 && value <= 1)) {
      throw new DOMException(`The volume ${value} is outside [0, 1].`, 'IndexSizeError')
    }
    if (value !== this.volume) {
      this.volume = value
      this.queue(() => this.fire('volumechange'))
    }
  }

  setMuted(value: boolean) {
    this.log('muted', value)
    if (value !== this.muted) {
      this.muted = value
      this.queue(() => this.fire('volumechange'))
    }
  }

  setPlaybackRate(value: number) {
    this.log('playbackRate', value)
    if (this.environment.options.unsupportedRates.includes(value)) {
      throw new DOMException(`The rate ${value} is not supported.`, 'NotSupportedError')
    }
    if (value !== this.rate) {
      this.rate = value
      this.queue(() => this.fire('ratechange'))
    }
  }

  setDefaultPlaybackRate(value: number) {
    this.log('defaultPlaybackRate', value)
    if (value !== this.defaultRate) {
      this.defaultRate = value
      this.queue(() => this.fire('ratechange'))
    }
  }

  getTextTracks() {
    this.textTracks ??= new FakeTextTrackList(this)
    return this.textTracks
  }

  private startPlaying(pending: PendingPlay) {
    if (this.ended || (Number.isFinite(this.duration) && this.time >= this.duration)) {
      this.seek(0)
    }
    if (this.paused) {
      this.paused = false
      this.queue(() => this.fire('play'))
      if (this.readyState < HAVE_FUTURE_DATA) {
        this.queue(() => this.fire('waiting'))
        this.pendingPlays.push(pending)
        return
      }
      this.pendingPlays.push(pending)
      this.queue(() => this.notifyPlaying())
      return
    }
    if (this.readyState >= HAVE_FUTURE_DATA) {
      this.queue(() => pending.resolve())
    } else {
      this.pendingPlays.push(pending)
    }
  }

  private notifyPlaying() {
    this.fire('playing')
    const pending = this.pendingPlays
    this.pendingPlays = []
    pending.forEach((play) => play.resolve())
  }

  private internalPause() {
    if (this.paused) {
      return
    }
    this.paused = true
    this.queue(() => {
      this.fire('timeupdate')
      this.fire('pause')
      const pending = this.pendingPlays
      this.pendingPlays = []
      pending.forEach((play) =>
        play.reject(new DOMException('The play() request was interrupted.', 'AbortError')),
      )
    })
  }

  private seek(value: number) {
    let time = Math.max(0, value)
    if (Number.isFinite(this.duration)) {
      time = Math.min(time, this.duration)
    }
    this.time = time
    this.ended = false
    if (this.readyState === HAVE_NOTHING) {
      return
    }
    this.seekGeneration += 1
    const generation = this.seekGeneration
    this.seeking = true
    this.queue(() => this.fire('seeking'))
    const complete = () => {
      if (generation !== this.seekGeneration) {
        return
      }
      this.seeking = false
      this.fire('timeupdate')
      this.fire('seeked')
    }
    if (this.environment.options.holdSeeks) {
      this.heldSeek = complete
    } else {
      this.queue(complete)
    }
  }

  // The browser's side, which the tests drive.

  /** Loads the source: `loadstart`, `durationchange`, `loadedmetadata` and the ready states. */
  async load(options: LoadOptions = {}) {
    const { duration = 300, readyState = HAVE_ENOUGH_DATA } = options
    await this.run(() => {
      this.queue(() => this.selectSource())
      this.queue(() => {
        this.duration = duration
        this.seekable = options.seekable ?? (Number.isFinite(duration) ? [[0, duration]] : [])
        this.buffered = options.buffered ?? []
        this.fire('durationchange')
        this.readyState = HAVE_METADATA
        this.fire('loadedmetadata')
        if (readyState >= HAVE_CURRENT_DATA) {
          this.readyState = HAVE_CURRENT_DATA
          this.fire('loadeddata')
        }
        this.explicitNetworkState = NETWORK_IDLE
      })
      if (readyState >= HAVE_FUTURE_DATA) {
        this.queue(() => this.reachFutureData(readyState))
      }
    })
  }

  /** Data arrives after a stall: `canplay`, then `playing` when not paused, `canplaythrough`. */
  async canPlay() {
    await this.run(() => this.queue(() => this.reachFutureData(HAVE_ENOUGH_DATA)))
  }

  private reachFutureData(readyState: number) {
    this.readyState = HAVE_FUTURE_DATA
    this.fire('canplay')
    if (!this.paused) {
      this.notifyPlaying()
    }
    if (readyState >= HAVE_ENOUGH_DATA) {
      this.readyState = HAVE_ENOUGH_DATA
      this.fire('canplaythrough')
    }
  }

  /** The playback position moves on by `seconds`: `timeupdate`; at the end, `end()`. */
  async advance(seconds: number) {
    await this.run(() => {
      const next = this.time + seconds
      if (Number.isFinite(this.duration) && next >= this.duration) {
        this.queue(() => this.reachEnd())
        return
      }
      this.time = next
      this.queue(() => this.fire('timeupdate'))
    })
  }

  /** Playback reaches the end: `timeupdate`, then `pause` and `ended` unless `loop`. */
  async end() {
    await this.run(() => this.queue(() => this.reachEnd()))
  }

  private reachEnd() {
    this.time = this.duration
    if (this.element.hasAttribute('loop')) {
      this.seek(0)
      return
    }
    this.fire('timeupdate')
    if (!this.paused) {
      this.paused = true
      this.ended = true
      this.fire('pause')
    } else {
      this.ended = true
    }
    this.fire('ended')
  }

  /** The data runs out while playing: `waiting`. */
  async stall() {
    await this.run(() => {
      this.readyState = HAVE_CURRENT_DATA
      this.queue(() => this.fire('waiting'))
    })
  }

  /** New buffered ranges: `progress`. */
  async progress(ranges: Array<[number, number]>) {
    await this.run(() => {
      this.buffered = ranges
      this.queue(() => this.fire('progress'))
    })
  }

  /** The load fails with a `MediaError` code: `error`. */
  async fail(code: number) {
    await this.run(() => {
      this.error = { code, message: '' }
      this.explicitNetworkState = code === MEDIA_ERR.unsupported ? NETWORK_NO_SOURCE : NETWORK_IDLE
      this.queue(() => this.fire('error'))
    })
  }

  /** A new source starts loading: `emptied` and the load algorithm's resets, then `loadstart`. */
  async reload() {
    await this.run(() => {
      this.queue(() => {
        this.paused = true
        this.ended = false
        this.seeking = false
        this.readyState = HAVE_NOTHING
        this.error = null
        this.rate = this.defaultRate
        this.time = 0
        this.duration = NaN
        this.buffered = []
        this.seekable = []
        this.fire('emptied')
        this.fire('durationchange')
        this.selected = false
        this.selectSource()
      })
    })
  }

  /** Completes the seek `holdSeeks` kept: `timeupdate`, `seeked`. */
  async completeSeek() {
    await this.run(() => {
      const complete = this.heldSeek
      this.heldSeek = null
      if (complete) {
        this.queue(complete)
      }
    })
  }

  /** The held `play()` calls go on as granted. */
  async releasePlay() {
    await this.run(() => {
      this.holdPlay = false
      const held = this.heldPlays
      this.heldPlays = []
      held.forEach((pending) => this.startPlaying(pending))
    })
  }

  /** Native controls, a media key or another script play the element. */
  async nativePlay() {
    await this.run(() => this.startPlaying({ resolve() {}, reject() {} }))
  }

  /** Native controls, a media key or another script pause the element. */
  async nativePause() {
    await this.run(() => this.internalPause())
  }

  /** Native controls or the system set the volume. */
  async nativeVolume(volume: number, muted = this.muted) {
    await this.run(() => {
      this.volume = volume
      this.muted = muted
      this.queue(() => this.fire('volumechange'))
    })
  }

  /** Native controls set the rate. */
  async nativeRate(rate: number) {
    await this.run(() => {
      this.rate = rate
      this.queue(() => this.fire('ratechange'))
    })
  }

  /** Native controls (or another script) seek. */
  async nativeSeek(time: number) {
    await this.run(() => this.seek(time))
  }

  /** Native controls show a track: its mode changes and `change` fires on the list. */
  async nativeShowTrack(id: string | null) {
    await this.run(() => {
      for (const track of this.getTextTracks()) {
        if (track.kind === 'captions' || track.kind === 'subtitles') {
          track.mode = track.id === id ? 'showing' : 'disabled'
        }
      }
    })
  }

  private async run(change: () => void) {
    await act(async () => {
      change()
      await this.environment.drain()
    })
  }
}

function fakeOf(element: object, environment: FakeMediaEnvironment) {
  let fake = environment.media.get(element)
  if (!fake) {
    fake = new FakeMedia(element as HTMLMediaElement, environment)
    environment.media.set(element, fake)
  }
  return fake
}

/** The fake media members of one window and the state of its elements. */
export class FakeMediaEnvironment {
  options: FakeMediaOptions = { ...DEFAULT_OPTIONS }
  readonly media = new WeakMap<object, FakeMedia>()
  readonly calls: FakeCall[] = []
  readonly cleanups: Array<() => void> = []
  activeEvent: string | null = null
  fullscreenElement: Element | null = null
  pictureInPictureElement: Element | null = null
  private tasks: Array<() => void> = []
  private scheduled = false
  private restores: Array<() => void> = []

  constructor(readonly win: Window & typeof globalThis) {}

  /** Changes the options; call it before rendering for the members that exist or not. */
  set(options: Partial<FakeMediaOptions>) {
    this.options = { ...this.options, ...options }
    this.patchOptional(this)
  }

  queue(task: () => void) {
    this.tasks.push(task)
    if (!this.scheduled) {
      this.scheduled = true
      queueMicrotask(() => this.runTasks())
    }
  }

  private runTasks() {
    this.scheduled = false
    while (this.tasks.length > 0) {
      const task = this.tasks.shift()!
      task()
    }
  }

  /** Lets the queued tasks and what they start (promise reactions) run. */
  async drain() {
    for (let index = 0; index < 20; index += 1) {
      await Promise.resolve()
      if (this.tasks.length === 0 && !this.scheduled) {
        await Promise.resolve()
      }
    }
  }

  /** The fake of a media element of this window. */
  of(element: Element) {
    return fakeOf(element, this)
  }

  /** The calls of `name` on `target` (the document for the `exit…` members). */
  callsOf(name: string, target?: EventTarget) {
    return this.calls.filter(
      (call) => call.name === name && (target === undefined || call.target === target),
    )
  }

  /** Something outside the player makes `element` the fullscreen element. */
  async enterFullscreenNatively(element: Element) {
    await act(async () => {
      this.fullscreenElement = element
      this.queue(() => element.dispatchEvent(fullscreenEvent('fullscreenchange')))
      await this.drain()
    })
  }

  /** The browser leaves fullscreen (Escape, a close request). */
  async exitFullscreenNatively() {
    await act(async () => {
      const previous = this.fullscreenElement
      this.fullscreenElement = null
      if (previous) {
        this.queue(() => previous.dispatchEvent(fullscreenEvent('fullscreenchange')))
      }
      await this.drain()
    })
  }

  install() {
    this.patch(this)
  }

  private patch(environment: FakeMediaEnvironment) {
    const win = this.win
    const doc = win.document
    const media = (element: object) => fakeOf(element, environment)

    const stopTrusted = (event: Event) => {
      if (event.isTrusted && event.target instanceof win.HTMLMediaElement) {
        event.stopImmediatePropagation()
      }
    }
    for (const type of MEDIA_EVENTS) {
      win.addEventListener(type, stopTrusted, true)
      this.restores.push(() => win.removeEventListener(type, stopTrusted, true))
    }
    const enter = (event: Event) => {
      this.activeEvent = event.type
      queueMicrotask(() => {
        if (this.activeEvent === event.type) {
          this.activeEvent = null
        }
      })
    }
    const leave = (event: Event) => {
      if (this.activeEvent === event.type) {
        this.activeEvent = null
      }
    }
    for (const type of ACTIVATION_EVENTS) {
      win.addEventListener(type, enter, true)
      win.addEventListener(type, leave)
      this.restores.push(() => {
        win.removeEventListener(type, enter, true)
        win.removeEventListener(type, leave)
      })
    }

    const proto = win.HTMLMediaElement.prototype
    this.define(proto, 'paused', { get: (el) => media(el).paused })
    this.define(proto, 'ended', { get: (el) => media(el).ended })
    this.define(proto, 'currentTime', {
      get: (el) => media(el).time,
      set: (el, value) => media(el).setCurrentTime(Number(value)),
    })
    this.define(proto, 'duration', { get: (el) => media(el).duration })
    this.define(proto, 'buffered', { get: (el) => new FakeTimeRanges(media(el).buffered) })
    this.define(proto, 'seekable', { get: (el) => new FakeTimeRanges(media(el).seekable) })
    this.define(proto, 'seeking', { get: (el) => media(el).seeking })
    this.define(proto, 'readyState', { get: (el) => media(el).readyState })
    this.define(proto, 'networkState', { get: (el) => media(el).networkState })
    this.define(proto, 'currentSrc', { get: (el) => media(el).currentSrc })
    this.define(proto, 'error', { get: (el) => media(el).error })
    this.define(proto, 'volume', {
      get: (el) => media(el).volume,
      set: (el, value) => media(el).setVolume(Number(value)),
    })
    this.define(proto, 'muted', {
      get: (el) => media(el).muted,
      set: (el, value) => media(el).setMuted(Boolean(value)),
    })
    this.define(proto, 'playbackRate', {
      get: (el) => media(el).rate,
      set: (el, value) => media(el).setPlaybackRate(Number(value)),
    })
    this.define(proto, 'defaultPlaybackRate', {
      get: (el) => media(el).defaultRate,
      set: (el, value) => media(el).setDefaultPlaybackRate(Number(value)),
    })
    this.define(proto, 'textTracks', { get: (el) => media(el).getTextTracks() })
    this.define(proto, 'play', {
      value(this: HTMLMediaElement) {
        return media(this).play()
      },
    })
    this.define(proto, 'pause', {
      value(this: HTMLMediaElement) {
        media(this).pause()
      },
    })
    this.define(proto, 'load', {
      value(this: HTMLMediaElement) {
        media(this).log('load', undefined)
      },
    })

    // Synthetic pointer events have no active pointer to capture (Slider's drag captures one).
    for (const method of ['setPointerCapture', 'hasPointerCapture', 'releasePointerCapture']) {
      this.define(win.Element.prototype, method, { value: () => false })
    }

    const video = win.HTMLVideoElement.prototype
    this.define(video, 'disablePictureInPicture', {
      get: (el) => (el as Element).hasAttribute('disablepictureinpicture'),
      set: (el, value) =>
        (el as Element).toggleAttribute('disablepictureinpicture', Boolean(value)),
    })
    this.define(video, 'requestPictureInPicture', {
      value(this: HTMLVideoElement) {
        const fake = media(this)
        fake.log('requestPictureInPicture', undefined)
        if (!environment.options.pictureInPictureEnabled || this.disablePictureInPicture) {
          return Promise.reject(new DOMException('Not allowed.', 'NotSupportedError'))
        }
        return new Promise((resolve) => {
          environment.queue(() => {
            const previous = environment.pictureInPictureElement
            environment.pictureInPictureElement = this
            if (previous && previous !== this) {
              previous.dispatchEvent(new Event('leavepictureinpicture', { bubbles: true }))
            }
            this.dispatchEvent(new Event('enterpictureinpicture', { bubbles: true }))
            resolve({ width: 320, height: 180 })
          })
        })
      },
    })

    this.define(doc, 'fullscreenElement', { get: () => environment.fullscreenElement })
    this.define(doc, 'pictureInPictureElement', {
      get: () => environment.pictureInPictureElement,
    })
    this.define(doc, 'pictureInPictureEnabled', {
      get: () => environment.options.pictureInPictureEnabled,
    })
    this.define(doc, 'exitPictureInPicture', {
      value() {
        environment.calls.push({
          name: 'exitPictureInPicture',
          during: environment.activeEvent,
          target: doc,
        })
        const previous = environment.pictureInPictureElement
        if (!previous) {
          return Promise.reject(new DOMException('Not in picture-in-picture.', 'InvalidStateError'))
        }
        return new Promise<void>((resolve) => {
          environment.queue(() => {
            environment.pictureInPictureElement = null
            previous.dispatchEvent(new Event('leavepictureinpicture', { bubbles: true }))
            resolve()
          })
        })
      },
    })
    this.patchOptional(this)
  }

  /** The members that exist or not by option. */
  private patchOptional(environment: FakeMediaEnvironment) {
    const win = this.win
    const doc = win.document
    const media = (element: object) => fakeOf(element, environment)
    const proto = win.HTMLMediaElement.prototype
    if (this.options.fastSeek) {
      this.define(proto, 'fastSeek', {
        value(this: HTMLMediaElement, time: number) {
          media(this).setCurrentTime(Number(time), 'fastSeek')
        },
      })
    } else {
      this.remove(proto, 'fastSeek')
    }

    if (this.options.requestFullscreen) {
      this.define(win.Element.prototype, 'requestFullscreen', {
        value(this: Element) {
          environment.calls.push({
            name: 'requestFullscreen',
            during: environment.activeEvent,
            target: this,
          })
          if (!environment.options.fullscreenAllowed) {
            environment.queue(() => this.dispatchEvent(fullscreenEvent('fullscreenerror')))
            return Promise.reject(new TypeError('Fullscreen request denied.'))
          }
          return new Promise<void>((resolve) => {
            environment.queue(() => {
              environment.fullscreenElement = this
              this.dispatchEvent(fullscreenEvent('fullscreenchange'))
              resolve()
            })
          })
        },
      })
      this.define(doc, 'fullscreenEnabled', { get: () => true })
      this.define(doc, 'exitFullscreen', {
        value() {
          environment.calls.push({
            name: 'exitFullscreen',
            during: environment.activeEvent,
            target: doc,
          })
          const previous = environment.fullscreenElement
          if (!previous) {
            return Promise.reject(new TypeError('Not in fullscreen.'))
          }
          return new Promise<void>((resolve) => {
            environment.queue(() => {
              environment.fullscreenElement = null
              previous.dispatchEvent(fullscreenEvent('fullscreenchange'))
              resolve()
            })
          })
        },
      })
    } else {
      this.remove(win.Element.prototype, 'requestFullscreen')
      this.remove(win.Document.prototype, 'exitFullscreen')
      this.remove(doc, 'exitFullscreen')
      this.define(doc, 'fullscreenEnabled', { get: () => false })
    }

    const video = win.HTMLVideoElement.prototype
    if (this.options.webkitEnterFullscreen) {
      this.define(video, 'webkitEnterFullscreen', {
        value(this: HTMLVideoElement) {
          const fake = media(this)
          fake.log('webkitEnterFullscreen', undefined)
          environment.queue(() => {
            fake.webkitFullscreen = true
            this.dispatchEvent(new Event('webkitbeginfullscreen'))
          })
        },
      })
      this.define(video, 'webkitExitFullscreen', {
        value(this: HTMLVideoElement) {
          const fake = media(this)
          fake.log('webkitExitFullscreen', undefined)
          environment.queue(() => {
            fake.webkitFullscreen = false
            this.dispatchEvent(new Event('webkitendfullscreen'))
          })
        },
      })
      this.define(video, 'webkitDisplayingFullscreen', {
        get: (el) => media(el).webkitFullscreen,
      })
      this.define(video, 'webkitSupportsFullscreen', { get: () => true })
    } else {
      this.remove(video, 'webkitEnterFullscreen')
      this.remove(video, 'webkitExitFullscreen')
      this.remove(video, 'webkitDisplayingFullscreen')
      this.remove(video, 'webkitSupportsFullscreen')
    }
  }

  private saved = new Map<object, Map<string, PropertyDescriptor | undefined>>()

  private save(target: object, key: string) {
    let keys = this.saved.get(target)
    if (!keys) {
      keys = new Map()
      this.saved.set(target, keys)
    }
    if (!keys.has(key)) {
      keys.set(key, Object.getOwnPropertyDescriptor(target, key))
    }
  }

  private define(
    target: object,
    key: string,
    member:
      | { get: (element: any) => unknown; set?: (element: any, value: unknown) => void }
      | { value: unknown },
  ) {
    this.save(target, key)
    if ('value' in member) {
      Object.defineProperty(target, key, {
        value: member.value,
        configurable: true,
        writable: true,
      })
      return
    }
    Object.defineProperty(target, key, {
      configurable: true,
      get(this: object) {
        return member.get(this)
      },
      set(this: object, value: unknown) {
        member.set?.(this, value)
      },
    })
  }

  /** Makes `key` absent from `target`, which owns it where the engine has it. */
  private remove(target: object, key: string) {
    this.save(target, key)
    delete (target as any)[key]
  }

  restore() {
    for (const cleanup of this.cleanups.splice(0)) {
      cleanup()
    }
    for (const restore of this.restores.splice(0)) {
      restore()
    }
    for (const [target, keys] of this.saved) {
      for (const [key, descriptor] of keys) {
        if (descriptor) {
          Object.defineProperty(target, key, descriptor)
        } else {
          delete (target as any)[key]
        }
      }
    }
    this.saved.clear()
  }
}

function fullscreenEvent(type: string) {
  return new Event(type, { bubbles: true, composed: true })
}

/**
 * Fakes the media members of `window` for each test (`useFakeMedia()` in the suite's `describe`)
 * and returns the environment of the running test.
 */
export function useFakeMedia() {
  const handle = { current: null as FakeMediaEnvironment | null }
  beforeEach(() => {
    const environment = new FakeMediaEnvironment(window as Window & typeof globalThis)
    environment.install()
    handle.current = environment
  })
  afterEach(() => {
    handle.current?.restore()
    handle.current = null
  })
  return () => handle.current!
}

// ---------------------------------------------------------------------------------------------
// Fixtures

export interface TrackSpec {
  id?: string
  kind: string
  label: string
  srclang: string
  default?: boolean
}

export const CAPTIONS: TrackSpec = { id: 'en', kind: 'captions', label: 'English', srclang: 'en' }
export const SUBTITLES: TrackSpec = {
  id: 'es',
  kind: 'subtitles',
  label: 'Español',
  srclang: 'es',
}
export const DESCRIPTIONS: TrackSpec = {
  id: 'desc',
  kind: 'descriptions',
  label: 'Descriptions',
  srclang: 'en',
}

export interface PlayerProps {
  rootProps?: Record<string, any>
  mediaProps?: Record<string, any>
  controlsProps?: Record<string, any>
  playProps?: Record<string, any>
  seekButtonProps?: Record<string, any>
  seekProps?: Record<string, any>
  seekThumbProps?: Record<string, any>
  muteProps?: Record<string, any>
  volumeProps?: Record<string, any>
  volumeThumbProps?: Record<string, any>
  captionsProps?: Record<string, any>
  pipProps?: Record<string, any>
  fullscreenProps?: Record<string, any>
  errorProps?: Record<string, any>
  /** The `<track>` children; `CAPTIONS`, `SUBTITLES` and `DESCRIPTIONS` by default. */
  tracks?: TrackSpec[]
  /** An `<audio>` in place of the `<video>`. */
  audio?: boolean
  /** The `src`; `null` renders the media without one. */
  src?: string | null
  /** Renders no Media. */
  noMedia?: boolean
  /** Renders a second Media after the first. */
  secondMedia?: boolean
  /** Rendered at the end of Controls. */
  extra?: React.ReactNode
  suffix?: string
}

function Icon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 10">
      <path d="M0 0L10 10" />
    </svg>
  )
}

/** Every part, icon-only buttons, a `<video src="talk.mp4">` with the three tracks. */
export function Player(props: PlayerProps) {
  const suffix = props.suffix ?? ''
  const id = (name: string) => `${name}${suffix}`
  const tracks = props.tracks ?? [CAPTIONS, SUBTITLES, DESCRIPTIONS]
  const src = props.src === null ? undefined : (props.src ?? 'talk.mp4')
  const mediaProps = {
    'data-testid': id('media'),
    src,
    render: props.audio ? <audio /> : undefined,
    ...props.mediaProps,
  }
  return (
    <MediaPlayer.Root data-testid={id('root')} {...props.rootProps}>
      {props.noMedia ? null : (
        <MediaPlayer.Media {...mediaProps}>
          {tracks.map((track, index) => (
            <track
              key={track.id ?? `track-${index}`}
              id={track.id}
              kind={track.kind}
              label={track.label}
              srcLang={track.srclang}
              default={track.default}
            />
          ))}
        </MediaPlayer.Media>
      )}
      {props.secondMedia ? (
        <MediaPlayer.Media data-testid={id('media-2nd')} src="other.mp4" />
      ) : null}
      <MediaPlayer.Controls data-testid={id('controls')} {...props.controlsProps}>
        <MediaPlayer.PlayButton data-testid={id('play')} {...props.playProps}>
          {props.playProps?.children ?? <Icon />}
        </MediaPlayer.PlayButton>
        <MediaPlayer.SeekButton data-testid={id('seek-back')} amount={-10}>
          <Icon />
        </MediaPlayer.SeekButton>
        <MediaPlayer.SeekButton data-testid={id('seek-forward')} {...props.seekButtonProps}>
          <Icon />
        </MediaPlayer.SeekButton>
        <MediaPlayer.Seek data-testid={id('seek')} {...props.seekProps}>
          <MediaPlayer.SeekControl data-testid={id('seek-control')}>
            <MediaPlayer.SeekTrack data-testid={id('seek-track')}>
              <MediaPlayer.SeekBuffered data-testid={id('seek-buffered')} />
              <MediaPlayer.SeekIndicator data-testid={id('seek-indicator')} />
              <MediaPlayer.SeekThumb data-testid={id('seek-thumb')} {...props.seekThumbProps} />
            </MediaPlayer.SeekTrack>
          </MediaPlayer.SeekControl>
        </MediaPlayer.Seek>
        <MediaPlayer.Time data-testid={id('time-current')} />
        <MediaPlayer.Time type="duration" data-testid={id('time-duration')} />
        <MediaPlayer.Time type="remaining" data-testid={id('time-remaining')} />
        <MediaPlayer.MuteButton data-testid={id('mute')} {...props.muteProps}>
          <Icon />
        </MediaPlayer.MuteButton>
        <MediaPlayer.Volume data-testid={id('volume')} {...props.volumeProps}>
          <MediaPlayer.VolumeControl data-testid={id('volume-control')}>
            <MediaPlayer.VolumeTrack data-testid={id('volume-track')}>
              <MediaPlayer.VolumeIndicator data-testid={id('volume-indicator')} />
              <MediaPlayer.VolumeThumb
                data-testid={id('volume-thumb')}
                {...props.volumeThumbProps}
              />
            </MediaPlayer.VolumeTrack>
          </MediaPlayer.VolumeControl>
        </MediaPlayer.Volume>
        <MediaPlayer.CaptionsButton data-testid={id('captions')} {...props.captionsProps}>
          <Icon />
        </MediaPlayer.CaptionsButton>
        <MediaPlayer.PictureInPictureButton data-testid={id('pip')} {...props.pipProps}>
          <Icon />
        </MediaPlayer.PictureInPictureButton>
        <MediaPlayer.FullscreenButton data-testid={id('fullscreen')} {...props.fullscreenProps}>
          <Icon />
        </MediaPlayer.FullscreenButton>
        {props.extra}
      </MediaPlayer.Controls>
      <MediaPlayer.Error data-testid={id('error')} {...props.errorProps} />
    </MediaPlayer.Root>
  )
}

/** `Player`: every part, the captions, subtitles and descriptions tracks. */
export function Basic(props: PlayerProps) {
  return <Player {...props} />
}

/** An `<audio>` element without tracks. */
export function Audio(props: PlayerProps) {
  return <Player tracks={[]} {...props} audio />
}

/** Only a `descriptions` track: no captions and no subtitles. */
export function NoTracks(props: PlayerProps) {
  return <Player tracks={[DESCRIPTIONS]} {...props} />
}

export interface ControlledProps extends PlayerProps {
  initial?: {
    volume?: number
    muted?: boolean
    playbackRate?: number
    textTrack?: string | null
  }
  /** The app never stores what a callback reports: the props stay as they are. */
  frozen?: boolean
  /** Called with each `onXChange` as `(name, value, details)`, before the state is set. */
  onChange?: (name: string, value: unknown, details: any) => void
}

/**
 * `volume`, `muted`, `playbackRate` and `textTrack` from state, each change stored unless
 * `frozen`. Buttons outside the player set them: `set-volume` (0.3), `set-muted` (true),
 * `set-rate` (2), `set-track` ('es').
 */
export function Controlled(props: ControlledProps) {
  const { initial = {}, frozen, onChange, ...rest } = props
  const [volume, setVolume] = React.useState(initial.volume ?? 1)
  const [muted, setMuted] = React.useState(initial.muted ?? false)
  const [playbackRate, setPlaybackRate] = React.useState(initial.playbackRate ?? 1)
  const [textTrack, setTextTrack] = React.useState<string | null>(initial.textTrack ?? null)
  const report = (name: string, set: (value: any) => void) => (value: unknown, details: any) => {
    onChange?.(name, value, details)
    rest.rootProps?.[`on${name[0].toUpperCase()}${name.slice(1)}Change`]?.(value, details)
    if (!frozen) {
      set(value)
    }
  }
  return (
    <div>
      <Player
        {...rest}
        rootProps={{
          ...rest.rootProps,
          volume,
          muted,
          playbackRate,
          textTrack,
          onVolumeChange: report('volume', setVolume),
          onMutedChange: report('muted', setMuted),
          onPlaybackRateChange: report('playbackRate', setPlaybackRate),
          onTextTrackChange: report('textTrack', setTextTrack),
        }}
      />
      <button type="button" data-testid="set-volume" onClick={() => setVolume(0.3)}>
        Set volume
      </button>
      <button type="button" data-testid="set-muted" onClick={() => setMuted(true)}>
        Set muted
      </button>
      <button type="button" data-testid="set-rate" onClick={() => setPlaybackRate(2)}>
        Set rate
      </button>
      <button type="button" data-testid="set-track" onClick={() => setTextTrack('es')}>
        Set track
      </button>
    </div>
  )
}

export const RATES = [0.5, 1, 1.5, 2]

/**
 * A rate menu: `Menu.RadioGroup` bound to the Root's `playbackRate`, its Portal's `container` the
 * Root (row 51). The trigger is `rate-trigger`, the items `rate-<rate>`.
 */
export function WithMenu(props: PlayerProps) {
  const [rate, setRate] = React.useState(1)
  const [root, setRoot] = React.useState<HTMLElement | null>(null)
  const menu = (
    <Menu.Root>
      <Menu.Trigger data-testid="rate-trigger">Speed</Menu.Trigger>
      <Menu.Portal container={root}>
        <Menu.Positioner>
          <Menu.Popup data-testid="rate-popup">
            <Menu.RadioGroup value={rate} onValueChange={(value: number) => setRate(value)}>
              {RATES.map((value) => (
                <Menu.RadioItem key={value} value={value} data-testid={`rate-${value}`}>
                  {`${value}×`}
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
  return (
    <Player
      {...props}
      rootProps={{
        ref: setRoot,
        playbackRate: rate,
        onPlaybackRateChange: (value: number) => setRate(value),
        ...props.rootProps,
      }}
      extra={root ? menu : null}
    />
  )
}

/** Two players: test ids without a suffix, then with `-2`. */
export function TwoPlayers(props: { first?: PlayerProps; second?: PlayerProps }) {
  return (
    <div>
      <Player {...props.first} />
      <Player suffix="-2" {...props.second} />
    </div>
  )
}

/** What the server renders: `Basic` with a `poster` and `preload`, nothing loaded. */
export function Server(props: PlayerProps) {
  return (
    <Player
      {...props}
      mediaProps={{ poster: 'poster.png', preload: 'metadata', ...props.mediaProps }}
    />
  )
}

// ---------------------------------------------------------------------------------------------
// Queries and actions

const byId = (name: string) => screen.getByTestId(name)

export const root = (suffix = '') => byId(`root${suffix}`)
export const media = (suffix = '') => byId(`media${suffix}`) as HTMLMediaElement
export const controls = (suffix = '') => byId(`controls${suffix}`)
export const button = (
  name: 'play' | 'seek-back' | 'seek-forward' | 'mute' | 'captions' | 'pip' | 'fullscreen',
  suffix = '',
) => byId(`${name}${suffix}`) as HTMLButtonElement
export const seek = (suffix = '') => byId(`seek${suffix}`)
export const seekControl = (suffix = '') => byId(`seek-control${suffix}`)
export const seekBuffered = (suffix = '') => byId(`seek-buffered${suffix}`)
export const seekInput = (suffix = '') =>
  byId(`seek-thumb${suffix}`).querySelector('input') as HTMLInputElement
export const volume = (suffix = '') => byId(`volume${suffix}`)
export const volumeInput = (suffix = '') =>
  byId(`volume-thumb${suffix}`).querySelector('input') as HTMLInputElement
export const time = (type: 'current' | 'duration' | 'remaining', suffix = '') =>
  byId(`time-${type}${suffix}`)
export const queryError = (suffix = '') => screen.queryByTestId(`error${suffix}`)

/** The Time's `aria-hidden` span: the drawn digits. */
export const drawn = (type: 'current' | 'duration' | 'remaining') =>
  time(type).querySelector(':scope > [aria-hidden="true"]')?.textContent ?? null
/** The Time's other span: the visually hidden long form. */
export const spoken = (type: 'current' | 'duration' | 'remaining') =>
  time(type).querySelector(':scope > span:not([aria-hidden])')?.textContent ?? null

/** The status region: the Root's last element child. */
export const region = (suffix = '') => root(suffix).lastElementChild as HTMLElement
export const announced = (suffix = '') => (region(suffix).textContent ?? '').replace(/⁠/g, '')

/**
 * Records the messages written into `element`: the text each mutation adds, without the repeat
 * marker. The same text written again is a second message.
 */
export function watchRegion(element: HTMLElement) {
  const messages: string[] = []
  const collect = (records: MutationRecord[]) => {
    for (const record of records) {
      const text =
        record.type === 'characterData'
          ? (record.target.textContent ?? '')
          : Array.from(record.addedNodes)
              .map((node) => node.textContent ?? '')
              .join('')
      if (text.replace(/⁠/g, '') !== '') {
        messages.push(text.replace(/⁠/g, ''))
      }
    }
  }
  const observer = new MutationObserver(collect)
  observer.observe(element, { childList: true, characterData: true, subtree: true })
  onTestFinished(() => observer.disconnect())
  return () => {
    collect(observer.takeRecords())
    return messages.slice()
  }
}

export const reasons = (spy: { mock: { calls: any[][] } }) =>
  spy.mock.calls.map((call) => call[1]?.reason)
export const values = (spy: { mock: { calls: any[][] } }) => spy.mock.calls.map((call) => call[0])

/** Lets the fake's tasks, the promises they settle and the framework's update run. */
export async function settle() {
  await act(async () => {
    for (let index = 0; index < 30; index += 1) {
      await Promise.resolve()
    }
  })
}

/** A script click, then the fake's tasks. */
export async function press(target: HTMLElement) {
  await act(async () => {
    await fireEvent.click(target)
  })
  await settle()
}

/** A `keydown` (and its `keyup`) at `target`; returns whether the keydown was not prevented. */
export async function pressKey(target: Element, key: string, init: Record<string, unknown> = {}) {
  let notPrevented = true
  await act(async () => {
    notPrevented = await fireEvent.keyDown(target, { key, ...init })
  })
  await act(async () => {
    await fireEvent.keyUp(target, { key, ...init })
  })
  await settle()
  return notPrevented
}

/** Focuses `element` inside `act`. */
export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** Advances the fake timers and lets the framework update. */
export async function tick(milliseconds: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds)
  })
  await settle()
}

/** Makes the Seek's Control 300 px wide at x 0, so a pointer at x `n` is `n` seconds of 300. */
export function stubSeekRect(element: HTMLElement = seekControl()) {
  const rect = new DOMRect(0, 0, 300, 10)
  const spy = vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => rect)
  onTestFinished(() => spy.mockRestore())
}

/** Makes the Volume's Control 100 px wide at x 0. */
export function stubVolumeRect(element: HTMLElement = byId('volume-control')) {
  const rect = new DOMRect(0, 0, 100, 10)
  const spy = vi.spyOn(element, 'getBoundingClientRect').mockImplementation(() => rect)
  onTestFinished(() => spy.mockRestore())
}

/** Presses the Seek's Control at `x` and drags through `moves`, releasing at the last one. */
export async function dragSeek(x: number, moves: number[], options: { release?: boolean } = {}) {
  const { release = true } = options
  const control = seekControl()
  await act(async () => {
    await fireEvent.pointerDown(control, { buttons: 1, clientX: x, pointerId: 1 })
  })
  await settle()
  for (const move of moves) {
    await act(async () => {
      await fireEvent.pointerMove(document.body, { buttons: 1, clientX: move, pointerId: 1 })
    })
    await settle()
  }
  if (release) {
    const last = moves.at(-1) ?? x
    await act(async () => {
      await fireEvent.pointerUp(document.body, { buttons: 1, clientX: last, pointerId: 1 })
    })
    await settle()
  }
}

// ---------------------------------------------------------------------------------------------
// The expected texts, derived with the `Intl` options of rows 39, 40, 42 and 43; `locale`
// `undefined` is the runtime's.

type Unit = 'hours' | 'minutes' | 'seconds'

const UNIT_NAME: Record<Unit, string> = { hours: 'hour', minutes: 'minute', seconds: 'second' }

const unitFormat = (unit: Unit, locale?: string) =>
  new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: UNIT_NAME[unit],
    unitDisplay: 'long',
    useGrouping: false,
  })

function split(seconds: number) {
  const whole = Math.abs(seconds)
  return {
    hours: Math.floor(whole / 3600),
    minutes: Math.floor((whole % 3600) / 60),
    seconds: whole % 60,
  }
}

/** The long form of whole `seconds`: "1 hour, 4 minutes, 5 seconds"; "0 seconds" at 0. */
export function longTime(seconds: number, locale?: string) {
  const parts = split(seconds)
  const words = (['hours', 'minutes', 'seconds'] as const)
    .filter((unit) => parts[unit] !== 0)
    .map((unit) => unitFormat(unit, locale).format(parts[unit]))
  if (words.length === 0) {
    return unitFormat('seconds', locale).format(0)
  }
  return new Intl.ListFormat(locale, { type: 'unit', style: 'long' }).format(words)
}

/** The literal between hours, minutes and seconds in the locale's time format. */
export function timeSeparator(locale?: string) {
  return (
    new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
      timeZone: 'UTC',
    })
      .formatToParts(new Date(Date.UTC(2000, 0, 1, 1, 4, 5)))
      .find((part) => part.type === 'literal')?.value ?? ':'
  )
}

function integer(value: number, pad: boolean, locale?: string) {
  return new Intl.NumberFormat(locale, {
    minimumIntegerDigits: pad ? 2 : 1,
    useGrouping: false,
  }).format(value)
}

/** The drawn digits of whole `seconds`: "1:05", or "0:01:05" with `hours`. */
export function digitalTime(seconds: number, options: { hours?: boolean; locale?: string } = {}) {
  const { hours = false, locale } = options
  const parts = split(seconds)
  const separator = timeSeparator(locale)
  if (hours) {
    return [
      integer(parts.hours, false, locale),
      integer(parts.minutes, true, locale),
      integer(parts.seconds, true, locale),
    ].join(separator)
  }
  return [
    integer(parts.hours * 60 + parts.minutes, false, locale),
    integer(parts.seconds, true, locale),
  ].join(separator)
}

export function minusSign(locale?: string) {
  return (
    new Intl.NumberFormat(locale).formatToParts(-1).find((part) => part.type === 'minusSign')
      ?.value ?? '-'
  )
}

/** Row 40's value text: the volume as a percent in the locale. */
export function percent(value: number, locale?: string) {
  return new Intl.NumberFormat(locale, { style: 'percent' }).format(value)
}
