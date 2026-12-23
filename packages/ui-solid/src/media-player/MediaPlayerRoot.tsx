import { createComponent, createEffect, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type {
  MediaPlayerActions,
  MediaPlayerChangeEventDetails,
  MediaPlayerChangeReason,
  MediaPlayerError,
  MediaPlayerLabels,
  MediaPlayerRootState as CoreMediaPlayerRootState,
  MediaPlayerTextTrack,
} from '@hamur/ui-core'
import {
  getMediaPlayerLocale,
  getMediaPlayerOptionLabels,
  getMediaPlayerSnapshot,
  mediaPlayerPrimitive,
  mediaPlayerTags,
} from '@hamur/ui-dom/media-player-primitive'
import type {
  MediaPlayerApi,
  MediaPlayerOptions,
  MediaPlayerView,
} from '@hamur/ui-dom/media-player-primitive'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { useSettled } from '../internals/hydration'
import { createParts, instanceContext, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const selectSnapshot = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerSnapshot(state, options)
const selectLocale = (state: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerLocale(state, options)
const selectLabels = (_: MediaPlayerView, options: MediaPlayerOptions) =>
  getMediaPlayerOptionLabels(options.labels)
const selectDisabled = (_: MediaPlayerView, options: MediaPlayerOptions) => options.disabled

const optionNames = optionKeys(mediaPlayerPrimitive)

/** The status region as the Root's last child; the controller syncs after every commit. */
const mediaPlayerRoot: RootCapability = (instance, options, props) => {
  const snapshot = useSelect(instance, selectSnapshot)
  const settled = useSettled()
  const status = usePart(instance, 'status', {}, 'div')
  const commit = () => untrack(() => (instance.api as unknown as MediaPlayerApi).sync())
  return {
    props: merge(props, {
      get children() {
        return followedBy(props.children, status)
      },
    }),
    after: () => {
      createEffect(
        () => [settled(), snapshot(), ...optionNames.map((name) => options[name])] as const,
        ([ready]) => {
          if (ready) commit()
        },
      )
    },
  }
}

export const mediaPlayerParts = createParts(
  mediaPlayerPrimitive,
  mediaPlayerTags,
  mediaPlayerRoot,
  () => {
    const direction = useDirection()
    return () => ({ rtl: direction() === 'rtl' })
  },
)

const RootContext = instanceContext(mediaPlayerPrimitive)

/** The Root's instance, or the error a part outside a Root throws. */
export function useMediaPlayerInstance(part: string): AnyInstance {
  const instance = useContext(RootContext)
  if (!instance) {
    throw new Error(
      `Base UI: MediaPlayer.${part} is rendered outside MediaPlayer.Root. ` +
        'Its state and actions come from the Root, so it cannot render. ' +
        `Place MediaPlayer.${part} inside MediaPlayer.Root.`,
    )
  }
  return instance
}

/** What the parts that read the player (the sliders' parts, the Time) follow. */
export function useMediaPlayerView(part: string) {
  const instance = useMediaPlayerInstance(part)
  return {
    controller: () => (instance.api as unknown as MediaPlayerApi).controller,
    snapshot: useSelect(instance, selectSnapshot),
    locale: useSelect(instance, selectLocale),
    labels: useSelect(instance, selectLabels),
    disabled: useSelect(instance, selectDisabled),
  }
}

/**
 * Groups all parts of the media player: the app's own media element and the controls bound to
 * it. Renders a `<div>` element, with the status region as its last child.
 *
 * Documentation: [Base UI Media Player](https://base-ui.com/react/components/media-player)
 */
export function MediaPlayerRoot(props: MediaPlayerRootProps): JSX.Element {
  return createComponent(mediaPlayerParts.Root, props as never)
}

export interface MediaPlayerRootState extends CoreMediaPlayerRootState {}

export type MediaPlayerRootChangeEventReason = MediaPlayerChangeReason
export type MediaPlayerRootChangeEventDetails = MediaPlayerChangeEventDetails

type ChangeHandler<Value> =
  | ((value: Value, eventDetails: MediaPlayerRootChangeEventDetails) => void)
  | undefined

export interface MediaPlayerRootProps
  extends
    PartProps<MediaPlayerRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      | 'class'
      | 'style'
      | 'ref'
      | 'children'
      | 'onError'
      | 'onDurationChange'
      | 'onVolumeChange'
      | 'onFullscreenChange'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * The volume, from 0 to 1. To leave it to the element, omit it and `defaultVolume`.
   */
  volume?: number | undefined
  /**
   * The volume written to the element on mount; without it the element's own volume stands.
   */
  defaultVolume?: number | undefined
  /**
   * Event handler called when the volume changes, before a part writes it; `cancel()` skips the
   * write, or writes the previous value back after a change the element made itself.
   */
  onVolumeChange?: ChangeHandler<number>
  /**
   * Whether the media is muted. To leave it to the element, omit it and `defaultMuted`.
   */
  muted?: boolean | undefined
  /**
   * Whether the media is muted on mount; without it the element's own `muted` stands.
   */
  defaultMuted?: boolean | undefined
  /**
   * Event handler called when `muted` changes.
   */
  onMutedChange?: ChangeHandler<boolean>
  /**
   * The playback rate, written to `defaultPlaybackRate` too so a new source keeps it.
   */
  playbackRate?: number | undefined
  /**
   * The playback rate on mount; without it the element's own rate stands.
   */
  defaultPlaybackRate?: number | undefined
  /**
   * Event handler called when the playback rate changes.
   */
  onPlaybackRateChange?: ChangeHandler<number>
  /**
   * The `id` of the shown captions or subtitles track, or `null` for none.
   */
  textTrack?: string | null | undefined
  /**
   * The track shown once it exists; without it the browser's automatic selection stands.
   */
  defaultTextTrack?: string | null | undefined
  /**
   * Event handler called when the shown captions or subtitles track changes.
   */
  onTextTrackChange?: ChangeHandler<string | null>
  /**
   * Event handler called with the captions and subtitles tracks, on mount and when one is added
   * or removed.
   */
  onTextTracksChange?: ChangeHandler<readonly MediaPlayerTextTrack[]>
  /**
   * Event handler called after the element started or stopped playing.
   */
  onPlayingChange?: ChangeHandler<boolean>
  /**
   * Event handler called after the element's current time changed, in seconds.
   */
  onCurrentTimeChange?: ChangeHandler<number>
  /**
   * Event handler called after the player entered or left fullscreen.
   */
  onFullscreenChange?: ChangeHandler<boolean>
  /**
   * Event handler called after the video entered or left picture-in-picture.
   */
  onPictureInPictureChange?: ChangeHandler<boolean>
  /**
   * Event handler called after the element's duration changed, in seconds.
   */
  onDurationChange?: ChangeHandler<number>
  /**
   * Event handler called when `play()` is rejected for another reason than an interruption.
   */
  onPlayError?:
    | ((error: unknown, eventDetails: MediaPlayerRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the element reports a media error.
   */
  onError?: ChangeHandler<MediaPlayerError>
  /**
   * The duration in seconds of a media that does not report one, such as a recorded file, which
   * cannot be sought without it.
   */
  duration?: number | undefined
  /**
   * The start position in seconds, applied once at the first `loadedmetadata`.
   * @default 0
   */
  defaultCurrentTime?: number | undefined
  /**
   * The seconds the arrow-key shortcuts seek by.
   * @default 5
   */
  seekStep?: number | undefined
  /**
   * The volume the arrow-key shortcuts change by.
   * @default 0.05
   */
  volumeStep?: number | undefined
  /**
   * Whether the keyboard shortcuts act while focus is inside the player.
   * @default true
   */
  keyboardShortcuts?: boolean | undefined
  /**
   * The milliseconds without activity before a playing player is idle; `0` never.
   * @default 2000
   */
  idleTimeout?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The locale of the times and the volume percent. Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The names and texts of the parts, in English by default.
   */
  labels?: Partial<MediaPlayerLabels> | undefined
  /**
   * A ref to imperative actions: `play()`, `pause()`, `togglePlaying()`, `seek(time)`,
   * `seekBy(delta)`, `requestFullscreen()`, `exitFullscreen()`, `requestPictureInPicture()` and
   * `exitPictureInPicture()`.
   */
  actionsRef?: { current: MediaPlayerActions | null } | undefined
}

export namespace MediaPlayerRoot {
  export type State = MediaPlayerRootState
  export type Props = MediaPlayerRootProps
  export type ChangeEventReason = MediaPlayerRootChangeEventReason
  export type ChangeEventDetails = MediaPlayerRootChangeEventDetails
  export type Actions = MediaPlayerActions
  export type Labels = MediaPlayerLabels
}
