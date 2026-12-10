import { getMediaPlayerSeekValueText, getMediaPlayerVolumeValueText } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  getClipboardTriggerText,
  getMediaPlayerSeekValues,
  getMediaPlayerVolumeValues,
} from '@hamur/ui-dom'
import {
  getMediaPlayerErrorText,
  getMediaPlayerLocale,
  getMediaPlayerOptionLabels,
  getMediaPlayerSnapshot,
  getMediaPlayerTimeText,
  mediaPlayerPrimitive,
  mediaPlayerTags,
} from '@hamur/ui-dom/media-player-primitive'
import type {
  MediaPlayerApi,
  MediaPlayerOptions,
  MediaPlayerView,
} from '@hamur/ui-dom/media-player-primitive'
import { sliderPrimitive, sliderTags } from '@hamur/ui-dom/slider'
import { afterCommit } from '../internals/commit'
import { changeEvents } from '../internals/events'
import { isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { defineParts, hasChildren, instanceOf } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { sliderHooks } from '../slider/base'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-media-player`
const SEEK = `${ROOT}-seek`
const VOLUME = `${ROOT}-volume`
const CHANGES = [
  'volume',
  'muted',
  'playbackRate',
  'textTrack',
  'textTracks',
  'playing',
  'currentTime',
  'fullscreen',
  'pictureInPicture',
  'duration',
]

/** The Media Player instance around `host`. */
const playerOf = (host: Element) => {
  const root = host.closest(ROOT)
  return root ? instanceOf(root) : undefined
}

const viewOf = (instance: AnyInstance, tracker?: Parameters<AnyInstance['view']>[0]) => {
  const view = instance.view(tracker)
  return { state: view.state as MediaPlayerView, options: view.options as MediaPlayerOptions }
}

/** A button named by the text of its children outside `aria-hidden` elements. */
const button: PartHooks = {
  options: (host) => ({ text: getClipboardTriggerText(host.firstElementChild ?? host) }),
}

/** A part whose text is the player's, written as it changes: unless the author wrote some. */
const texted =
  (text: (state: MediaPlayerView, options: MediaPlayerOptions) => string | null | undefined) =>
  (element: HTMLElement, instance: AnyInstance) =>
    instance.watch((tracker) => {
      const { state, options } = viewOf(instance, tracker)
      const next = text(state, options) ?? ''
      if (element.textContent !== next) element.textContent = next
    })

const parts = defineParts(mediaPlayerPrimitive, mediaPlayerTags, {
  parts: {
    root: {
      options: (host) => ({
        ...changeEvents(host, CHANGES),
        ...authorLabels(host),
        rtl: isRtl(host),
      }),
      // The status region is the root's last child; the controller syncs after each commit.
      bind(element, instance) {
        const status =
          element.querySelector(`:scope > ${ROOT}-status`) ??
          element.ownerDocument.createElement(`${ROOT}-status`)
        const written = status.parentElement === element
        if (!written) element.append(status)
        const stop = afterCommit(element, instance, () => (instance.api as MediaPlayerApi).sync())
        return () => {
          stop()
          if (!written) status.remove()
        }
      },
    },
    playButton: button,
    seekButton: button,
    muteButton: button,
    captionsButton: button,
    pictureInPictureButton: button,
    fullscreenButton: button,
    seekBuffered: {
      options: (host) => ({
        orientation: (host.closest(SEEK) as Props | null)?.orientation ?? 'horizontal',
      }),
    },
    // The hidden long form and the drawn text, each a `<span>` with its slot's attributes.
    time: {
      bind(element, instance) {
        const span = (slot: 'timeSpoken' | 'timeDrawn') => {
          const made = element.ownerDocument.createElement('span')
          const { attrs } = instance.part(slot as never).evaluate({} as never)
          for (const [name, value] of Object.entries(attrs))
            if (value !== undefined) made.setAttribute(name, value)
          return made
        }
        const spoken = span('timeSpoken')
        const drawn = span('timeDrawn')
        element.replaceChildren(spoken, drawn)
        const stop = instance.watch((tracker) => {
          const { state, options } = viewOf(instance, tracker)
          const text = getMediaPlayerTimeText(state, options, (element as Props).type)
          if (spoken.textContent !== text.spoken) spoken.textContent = text.spoken
          if (drawn.textContent !== text.drawn) drawn.textContent = text.drawn
        })
        return () => {
          stop()
          spoken.remove()
          drawn.remove()
        }
      },
    },
    error: {
      bind: (element, instance) =>
        hasChildren(element) ? undefined : texted(getMediaPlayerErrorText)(element, instance),
    },
  },
})

interface SliderKind {
  tag: string
  values(state: MediaPlayerView, options: MediaPlayerOptions): Props
  change(api: MediaPlayerApi, value: number, details: Props): void
  commit?(api: MediaPlayerApi, value: number, details: Props): void
  thumb(state: MediaPlayerView, options: MediaPlayerOptions): { label: string; valueText: string }
}

const SEEK_KIND: SliderKind = {
  tag: SEEK,
  values(state, options) {
    const { available, max, value } = getMediaPlayerSeekValues(
      getMediaPlayerSnapshot(state, options),
    )
    return { max, value, off: !available }
  },
  change: (api, value, details) => api.controller.changeSeek(value, details.reason),
  commit: (api, value, details) => api.controller.commitSeek(value, details.reason),
  thumb(state, options) {
    const snapshot = getMediaPlayerSnapshot(state, options)
    const labels = getMediaPlayerOptionLabels(options.labels)
    return {
      label: labels.seek,
      valueText: getMediaPlayerSeekValueText({
        currentTime: getMediaPlayerSeekValues(snapshot).shownTime,
        duration: snapshot.duration,
        labels,
        locale: getMediaPlayerLocale(state, options),
      }),
    }
  },
}

const VOLUME_KIND: SliderKind = {
  tag: VOLUME,
  values(state, options) {
    const { value, unavailable, off } = getMediaPlayerVolumeValues(
      getMediaPlayerSnapshot(state, options),
    )
    return { max: 1, value, off, unavailable }
  },
  change: (api, value, details) =>
    api.controller.changeVolume(value, details.reason, details.event),
  thumb(state, options) {
    const snapshot = getMediaPlayerSnapshot(state, options)
    const labels = getMediaPlayerOptionLabels(options.labels)
    return {
      label: labels.volume,
      valueText: getMediaPlayerVolumeValueText({
        volume: snapshot.volume,
        muted: snapshot.muted,
        labels,
        locale: getMediaPlayerLocale(state, options),
      }),
    }
  },
}

/** A Slider bound to the player: its value, range and changes are the player's. */
function definePlayerSlider(kind: SliderKind, step: number, largeStep: number) {
  const { label: _label, value: _value, ...tags } = sliderTags
  const handlerSets = new WeakMap<HTMLElement, Props>()
  const handlers = (host: HTMLElement) => {
    let made = handlerSets.get(host)
    if (!made)
      handlerSets.set(
        host,
        (made = {
          onValueChange(value: number, details: Props) {
            host.dispatchEvent(
              new CustomEvent('valuechange', { detail: { value, details }, composed: true }),
            )
            const player = playerOf(host)
            if (player && !details.isCanceled)
              kind.change(player.api as MediaPlayerApi, value, details)
          },
          onValueCommitted(value: number, details: Props) {
            ;(host as Props).onValueCommitted?.(value, details)
            const player = playerOf(host)
            if (player) kind.commit?.(player.api as MediaPlayerApi, value, details)
          },
        }),
      )
    return made
  }
  return defineParts(sliderPrimitive, tags, {
    names: { root: kind.tag, parts: kind.tag },
    parts: {
      ...sliderHooks,
      root: {
        options(host) {
          const player = playerOf(host)
          if (!player) return handlers(host)
          const { state, options } = viewOf(player)
          const { max, value, off } = kind.values(state, options)
          const own = host as Props
          return {
            ...sliderHooks.root.options!(host),
            ...handlers(host),
            step: own.getAttribute('step') == null ? step : Number(own.getAttribute('step')),
            largeStep:
              own.getAttribute('large-step') == null
                ? largeStep
                : Number(own.getAttribute('large-step')),
            // Seek and Volume take no form field.
            name: undefined,
            form: undefined,
            format: undefined,
            min: 0,
            max,
            value,
            disabled: own.hasAttribute('disabled') || options.disabled || off,
          }
        },
        bind(element, instance, part) {
          const stop = sliderHooks.root.bind?.(element, instance, part)
          const player = playerOf(part.host)
          const watch = player?.watch((tracker) => {
            const { state, options } = viewOf(player, tracker)
            const { unavailable } = kind.values(state, options)
            element.toggleAttribute('data-unavailable', Boolean(unavailable))
            queueMicrotask(part.refresh)
          })
          return () => {
            watch?.()
            stop?.()
          }
        },
      },
      thumb: {
        ...sliderHooks.thumb,
        // The player's name and value text, unless the author wrote their own.
        options(host) {
          const player = playerOf(host)
          const base = sliderHooks.thumb.options!(host)
          if (!player) return base
          const own = host as Props
          const text = () => {
            const { state, options } = viewOf(player)
            return kind.thumb(state, options)
          }
          return {
            ...base,
            getAriaLabel:
              own.getAriaLabel ??
              (host.hasAttribute('aria-labelledby')
                ? undefined
                : () => host.getAttribute('aria-label') ?? text().label),
            getAriaValueText:
              own.getAriaValueText ??
              (() => host.getAttribute('aria-valuetext') ?? text().valueText),
          }
        },
      },
    },
  })
}

const seek = definePlayerSlider(SEEK_KIND, 1, 10)
const volume = definePlayerSlider(VOLUME_KIND, 0.05, 0.1)

type SliderParts = Elements<typeof sliderPrimitive, typeof sliderTags>

/** The app's own media element and the controls bound to it: `<hamur-media-player>` and its parts. */
export const MediaPlayer: Pick<
  Elements<typeof mediaPlayerPrimitive, typeof mediaPlayerTags>,
  | 'Root'
  | 'Media'
  | 'Controls'
  | 'PlayButton'
  | 'SeekButton'
  | 'SeekBuffered'
  | 'Time'
  | 'MuteButton'
  | 'CaptionsButton'
  | 'PictureInPictureButton'
  | 'FullscreenButton'
  | 'Error'
> & {
  Seek: SliderParts['Root']
  SeekControl: SliderParts['Control']
  SeekTrack: SliderParts['Track']
  SeekIndicator: SliderParts['Indicator']
  SeekThumb: SliderParts['Thumb']
  Volume: SliderParts['Root']
  VolumeControl: SliderParts['Control']
  VolumeTrack: SliderParts['Track']
  VolumeIndicator: SliderParts['Indicator']
  VolumeThumb: SliderParts['Thumb']
} = {
  Root: parts.Root,
  Media: parts.Media,
  Controls: parts.Controls,
  PlayButton: parts.PlayButton,
  SeekButton: parts.SeekButton,
  Seek: seek.Root,
  SeekControl: seek.Control,
  SeekTrack: seek.Track,
  SeekBuffered: parts.SeekBuffered,
  SeekIndicator: seek.Indicator,
  SeekThumb: seek.Thumb,
  Time: parts.Time,
  MuteButton: parts.MuteButton,
  Volume: volume.Root,
  VolumeControl: volume.Control,
  VolumeTrack: volume.Track,
  VolumeIndicator: volume.Indicator,
  VolumeThumb: volume.Thumb,
  CaptionsButton: parts.CaptionsButton,
  PictureInPictureButton: parts.PictureInPictureButton,
  FullscreenButton: parts.FullscreenButton,
  Error: parts.Error,
}
