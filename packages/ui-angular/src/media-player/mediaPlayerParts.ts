import type { Signal } from '@angular/core'
import {
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { MediaPlayerTimeType } from '@hamur/ui-core'
import { warnOnButtonMismatch } from '@hamur/ui-dom'
import type { MediaPlayerController } from '@hamur/ui-dom'
import {
  getMediaPlayerErrorText,
  getMediaPlayerLocale,
  getMediaPlayerOptionLabels,
  getMediaPlayerSnapshot,
  getMediaPlayerTimeText,
  mediaPlayerPrimitive,
} from '@hamur/ui-dom/media-player-primitive'
import type {
  MediaPlayerApi,
  MediaPlayerOptions,
  MediaPlayerView,
} from '@hamur/ui-dom/media-player-primitive'
import { isDevelopment } from '../internals/dev'
import { injectDirection } from '../internals/direction'
import { appendNodes, replaceChildNodes } from '../internals/dom'
import { injectModel } from '../internals/instanceModel'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'
import { useContent } from '../internals/content'
import { useTriggerText } from '../internals/triggerText'
import { injectSliderOrientation } from '../slider/sliderParts'

interface Owner {
  [member: string]: any
}

const numberOr = (fallback: number) => (value: unknown) =>
  value === null || value === undefined || value === '' ? fallback : Number(value)

export const toDefaultCurrentTime = numberOr(0)
export const toSeekStep = numberOr(5)
export const toVolumeStep = numberOr(0.05)
export const toIdleTimeout = numberOr(2000)
export const toTimeType = (value: unknown) => (value ?? 'current') as MediaPlayerTimeType

const api = (root: Root) => instanceOf(root).api as unknown as MediaPlayerApi
const tails = new WeakMap<HTMLElement, () => void>()

/** A part placed outside the Root throws, as it always has. */
function requireRoot(part: string) {
  if (!inject(tokenOf(mediaPlayerPrimitive), { optional: true })) {
    throw new Error(
      `Base UI: MediaPlayer.${part} is rendered outside MediaPlayer.Root. ` +
        'Its state and actions come from the Root, so it cannot render. ' +
        `Place MediaPlayer.${part} inside MediaPlayer.Root.`,
    )
  }
}

/**
 * The Root's side the primitive leaves to the renderer: the change callbacks are the outputs
 * (each with its own payload name), the direction, the status region as its last child, and
 * `api.sync()` after every render of the Root and every change of the snapshot.
 */
export function injectMediaPlayerRoot(owner: Owner): PartHooks {
  const root = injectRoot(mediaPlayerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const status = injectSlotElement(root, 'status', 'div')
  tails.set(host, () => appendNodes(host, status.element))

  if (!injectSsrState().server) {
    const snapshot = injectModel(root, (state) => (state as MediaPlayerView).snapshot)
    afterRenderEffect({
      read: () => {
        root.options?.()
        snapshot()
        untracked(() => api(root).sync())
      },
    })
  }

  return {
    props: () => ({ 'aria-labelledby': owner.ariaLabelledBy() }),
    options: () => ({
      rtl: direction() === 'rtl',
      duration: owner.fallbackDuration(),
      onVolumeChange: (volume: number, details: unknown) =>
        owner.volumeChange.emit({ volume, details }),
      onMutedChange: (muted: boolean, details: unknown) =>
        owner.mutedChange.emit({ muted, details }),
      onPlaybackRateChange: (playbackRate: number, details: unknown) =>
        owner.playbackRateChange.emit({ playbackRate, details }),
      onTextTrackChange: (textTrack: string | null, details: unknown) =>
        owner.textTrackChange.emit({ textTrack, details }),
      onTextTracksChange: (textTracks: unknown, details: unknown) =>
        owner.textTracksChange.emit({ textTracks, details }),
      onPlayingChange: (playing: boolean, details: unknown) =>
        owner.playingChange.emit({ playing, details }),
      onCurrentTimeChange: (currentTime: number, details: unknown) =>
        owner.currentTimeChange.emit({ currentTime, details }),
      onFullscreenChange: (fullscreen: boolean, details: unknown) =>
        owner.fullscreenChange.emit({ fullscreen, details }),
      onPictureInPictureChange: (pictureInPicture: boolean, details: unknown) =>
        owner.pictureInPictureChange.emit({ pictureInPicture, details }),
      onDurationChange: (duration: number, details: unknown) =>
        owner.durationChange.emit({ duration, details }),
      onPlayError: (error: unknown, details: unknown) => owner.playError.emit({ error, details }),
      onError: (error: unknown, details: unknown) => owner.error.emit({ error, details }),
    }),
  }
}

export const appendMediaPlayerStatus = (host: HTMLElement) => tails.get(host)!()

/** The controller's snapshot: a new one whenever the element or the player changes. */
export function injectMediaPlayerSnapshot() {
  const model = injectModel(injectRoot(mediaPlayerPrimitive), (state, options) =>
    getMediaPlayerSnapshot(state as MediaPlayerView, options as MediaPlayerOptions),
  )
  return computed(() => model().value)
}

/** The controller of the Root, once the instance exists. */
export function injectMediaPlayerController() {
  const root = injectRoot(mediaPlayerPrimitive)
  return (): MediaPlayerController => api(root).controller
}

/** What the Seek, the Volume and their thumbs read from the Root, which they throw without. */
export function injectMediaPlayerContext(part: string) {
  requireRoot(part)
  const root = injectRoot(mediaPlayerPrimitive)
  const model = injectModel(root, (state, options) => {
    const view = state as MediaPlayerView
    const resolved = options as MediaPlayerOptions
    return {
      snapshot: getMediaPlayerSnapshot(view, resolved),
      disabled: resolved.disabled,
      labels: getMediaPlayerOptionLabels(resolved.labels),
      locale: getMediaPlayerLocale(view, resolved),
    }
  })
  return {
    snapshot: computed(() => model().value.snapshot),
    disabled: computed(() => model().value.disabled),
    labels: computed(() => model().value.labels),
    locale: computed(() => model().value.locale),
    controller: (): MediaPlayerController => api(root).controller,
  }
}

const within =
  (part: string) =>
  (_owner: object): PartHooks => {
    requireRoot(part)
    return {}
  }

export const injectMediaPlayerMedia = within('Media')
export const injectMediaPlayerControls = within('Controls')

/** The text of the children names the button, and a host that is not a button warns in development. */
function injectButton(part: string, owner: Owner): PartHooks {
  requireRoot(part)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = useTriggerText(host)
  afterNextRender(() => {
    if (isDevelopment()) warnOnButtonMismatch(host, untracked(owner.nativeButton))
  })
  return { props: () => ({ text: text(), 'aria-labelledby': owner.ariaLabelledBy() }) }
}

/** The SeekButton's `amount`, under the member it had before the generator. */
export const injectMediaPlayerAmountInput = (owner: Owner): Signal<number> => owner.amount

export const injectMediaPlayerPlayButton = (owner: Owner) => injectButton('PlayButton', owner)
export const injectMediaPlayerSeekButton = (owner: Owner) => injectButton('SeekButton', owner)
export const injectMediaPlayerMuteButton = (owner: Owner) => injectButton('MuteButton', owner)
export const injectMediaPlayerCaptionsButton = (owner: Owner) =>
  injectButton('CaptionsButton', owner)
export const injectMediaPlayerPictureInPictureButton = (owner: Owner) =>
  injectButton('PictureInPictureButton', owner)
export const injectMediaPlayerFullscreenButton = (owner: Owner) =>
  injectButton('FullscreenButton', owner)

/** The Seek's buffered bar follows the orientation of the Slider it is placed in. */
export function injectMediaPlayerSeekBuffered(_owner: object): PartHooks {
  requireRoot('SeekBuffered')
  const orientation = injectSliderOrientation()
  return { props: () => ({ orientation: orientation() }) }
}

/** The visually hidden long form and the drawn text, the only children of the Time: the author's content is dropped (decision 179). */
export function injectMediaPlayerTime(owner: Owner): PartHooks {
  requireRoot('Time')
  const root = injectRoot(mediaPlayerPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const spoken = injectSlotElement(root, 'timeSpoken', 'span')
  const drawn = injectSlotElement(root, 'timeDrawn', 'span')
  const text = injectModel(root, (state, options) =>
    getMediaPlayerTimeText(state as MediaPlayerView, options as MediaPlayerOptions, owner.type()),
  )
  effect(() => {
    const parts = text().value
    untracked(() => {
      if (spoken.element.textContent !== parts.spoken) spoken.element.textContent = parts.spoken
      if (drawn.element.textContent !== parts.drawn) drawn.element.textContent = parts.drawn
    })
  })
  tails.set(host, () => replaceChildNodes(host, spoken.element, drawn.element))
  return {}
}

export const appendMediaPlayerTime = (host: HTMLElement) => tails.get(host)!()

const isContent = (node: ChildNode) =>
  node.nodeType !== 8 && !(node.nodeType === 3 && (node as Text).data.trim() === '')

/** The label of the error, unless the template gave the Error content of its own. */
export function injectMediaPlayerError(_owner: object): PartHooks {
  requireRoot('Error')
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = injectModel(injectRoot(mediaPlayerPrimitive), (state, options) =>
    getMediaPlayerErrorText(state as MediaPlayerView, options as MediaPlayerOptions),
  )
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= !Array.from(host.childNodes).some(isContent)),
  )
  return {}
}
