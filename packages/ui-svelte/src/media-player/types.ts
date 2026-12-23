import type {
  MediaPlayerActions,
  MediaPlayerButtonState,
  MediaPlayerChangeEventDetails,
  MediaPlayerChangeReason,
  MediaPlayerError as MediaPlayerErrorCode,
  MediaPlayerLabels,
  MediaPlayerRootState as CoreMediaPlayerRootState,
  MediaPlayerTextTrack,
  MediaPlayerTimeType,
} from '@hamur/ui-core'
import type { HTMLVideoAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  SliderRootChangeEventDetails,
  SliderRootChangeEventReason,
  SliderRootCommitEventDetails,
  SliderRootCommitEventReason,
  SliderRootProps,
  SliderRootState,
  SliderThumbProps,
  SliderThumbState,
} from '../slider/types'

export interface MediaPlayerRootState extends CoreMediaPlayerRootState {}

export type MediaPlayerRootChangeEventReason = MediaPlayerChangeReason
export type MediaPlayerRootChangeEventDetails = MediaPlayerChangeEventDetails
export type MediaPlayerRootActions = MediaPlayerActions
export type MediaPlayerRootLabels = MediaPlayerLabels

type ChangeHandler<Value> =
  | ((value: Value, eventDetails: MediaPlayerRootChangeEventDetails) => void)
  | undefined

export interface MediaPlayerRootProps extends PartProps<MediaPlayerRootState> {
  ref?: HTMLDivElement | null | undefined
  /** The volume, from 0 to 1. To leave it to the element, omit it and `defaultVolume`. */
  volume?: number | undefined
  /** The volume written to the element on mount; without it the element's own volume stands. */
  defaultVolume?: number | undefined
  /**
   * Event handler called when the volume changes, before a part writes it; `cancel()` skips the
   * write, or writes the previous value back after a change the element made itself.
   */
  onVolumeChange?: ChangeHandler<number>
  /** Whether the media is muted. To leave it to the element, omit it and `defaultMuted`. */
  muted?: boolean | undefined
  /** Whether the media is muted on mount; without it the element's own `muted` stands. */
  defaultMuted?: boolean | undefined
  /** Event handler called when `muted` changes. */
  onMutedChange?: ChangeHandler<boolean>
  /** The playback rate, written to `defaultPlaybackRate` too so a new source keeps it. */
  playbackRate?: number | undefined
  /** The playback rate on mount; without it the element's own rate stands. */
  defaultPlaybackRate?: number | undefined
  /** Event handler called when the playback rate changes. */
  onPlaybackRateChange?: ChangeHandler<number>
  /** The `id` of the shown captions or subtitles track, or `null` for none. */
  textTrack?: string | null | undefined
  /** The track shown once it exists; without it the browser's automatic selection stands. */
  defaultTextTrack?: string | null | undefined
  /** Event handler called when the shown captions or subtitles track changes. */
  onTextTrackChange?: ChangeHandler<string | null>
  /**
   * Event handler called with the captions and subtitles tracks, on mount and when one is added
   * or removed.
   */
  onTextTracksChange?: ChangeHandler<readonly MediaPlayerTextTrack[]>
  /** Event handler called after the element started or stopped playing. */
  onPlayingChange?: ChangeHandler<boolean>
  /** Event handler called after the element's current time changed, in seconds. */
  onCurrentTimeChange?: ChangeHandler<number>
  /** Event handler called after the player entered or left fullscreen. */
  onFullscreenChange?: ChangeHandler<boolean>
  /** Event handler called after the video entered or left picture-in-picture. */
  onPictureInPictureChange?: ChangeHandler<boolean>
  /** Event handler called after the element's duration changed, in seconds. */
  onDurationChange?: ChangeHandler<number>
  /** Event handler called when `play()` is rejected for another reason than an interruption. */
  onPlayError?:
    | ((error: unknown, eventDetails: MediaPlayerRootChangeEventDetails) => void)
    | undefined
  /** Event handler called when the element reports a media error. */
  onError?: ChangeHandler<MediaPlayerErrorCode>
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
  /** The locale of the times and the volume percent. Defaults to the user's runtime locale. */
  locale?: Intl.LocalesArgument | undefined
  /** The names and texts of the parts, in English by default. */
  labels?: Partial<MediaPlayerLabels> | undefined
  /**
   * A ref to imperative actions: `play()`, `pause()`, `togglePlaying()`, `seek(time)`,
   * `seekBy(delta)`, `requestFullscreen()`, `exitFullscreen()`, `requestPictureInPicture()` and
   * `exitPictureInPicture()`.
   */
  actionsRef?: { current: MediaPlayerRootActions | null } | undefined
}

export interface MediaPlayerMediaState {}

export interface MediaPlayerMediaProps
  extends PartProps<MediaPlayerMediaState>, Omit<HTMLVideoAttributes, keyof PartProps> {
  ref?: HTMLMediaElement | null | undefined
}

export interface MediaPlayerControlsState {
  /** Whether the player is playing without activity for `idleTimeout`. */
  idle: boolean
}

export interface MediaPlayerControlsProps extends PartProps<MediaPlayerControlsState> {
  ref?: HTMLDivElement | null | undefined
}

export interface MediaPlayerButtonProps<State> extends PartProps<State> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable while disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface MediaPlayerPlayButtonState extends MediaPlayerButtonState {
  /** Whether the media is playing. */
  playing: boolean
  /** Whether the media is paused. */
  paused: boolean
  /** Whether the media has ended. */
  ended: boolean
}

export interface MediaPlayerPlayButtonProps extends MediaPlayerButtonProps<MediaPlayerPlayButtonState> {}

export interface MediaPlayerSeekButtonState extends MediaPlayerButtonState {}

export interface MediaPlayerSeekButtonProps extends MediaPlayerButtonProps<MediaPlayerSeekButtonState> {
  /**
   * The seconds to seek by; a negative amount seeks back.
   * @default 10
   */
  amount?: number | undefined
}

export interface MediaPlayerSeekState extends SliderRootState {}

/** Slider Root's props; the ones the media binds are not taken (row 24). */
export interface MediaPlayerSeekProps extends SliderRootProps<number> {
  value?: never
  defaultValue?: never
  min?: never
  max?: never
  minStepsBetweenValues?: never
  thumbCollisionBehavior?: never
  name?: never
  form?: never
  format?: never
}

export type MediaPlayerSeekChangeEventReason = SliderRootChangeEventReason
export type MediaPlayerSeekChangeEventDetails = SliderRootChangeEventDetails
export type MediaPlayerSeekCommitEventReason = SliderRootCommitEventReason
export type MediaPlayerSeekCommitEventDetails = SliderRootCommitEventDetails

export interface MediaPlayerSeekBufferedState {}

export interface MediaPlayerSeekBufferedProps extends PartProps<MediaPlayerSeekBufferedState> {
  ref?: HTMLDivElement | null | undefined
}

export interface MediaPlayerSeekThumbState extends SliderThumbState {}

export interface MediaPlayerSeekThumbProps extends SliderThumbProps {}

export interface MediaPlayerTimeState {
  /** Which time is shown. */
  type: MediaPlayerTimeType
  /** Whether the duration is unknown, so the time cannot be drawn. */
  unknown: boolean
}

export interface MediaPlayerTimeProps extends PartProps<MediaPlayerTimeState> {
  ref?: HTMLTimeElement | null | undefined
  /**
   * Which time to show: the current time, the duration or the time remaining.
   * @default 'current'
   */
  type?: MediaPlayerTimeType | undefined
}

export interface MediaPlayerMuteButtonState extends MediaPlayerButtonState {
  /** Whether the media is muted. */
  muted: boolean
}

export interface MediaPlayerMuteButtonProps extends MediaPlayerButtonProps<MediaPlayerMuteButtonState> {}

export interface MediaPlayerVolumeState extends SliderRootState {}

export interface MediaPlayerVolumeProps extends MediaPlayerSeekProps {
  /**
   * The granularity with which the volume changes with the arrow keys and a pointer.
   * @default 0.05
   */
  step?: number | undefined
  /**
   * The volume change with Shift and an arrow key, or with Page Up and Page Down.
   * @default 0.1
   */
  largeStep?: number | undefined
}

export type MediaPlayerVolumeChangeEventReason = SliderRootChangeEventReason
export type MediaPlayerVolumeChangeEventDetails = SliderRootChangeEventDetails
export type MediaPlayerVolumeCommitEventReason = SliderRootCommitEventReason
export type MediaPlayerVolumeCommitEventDetails = SliderRootCommitEventDetails

export interface MediaPlayerVolumeThumbState extends SliderThumbState {}

export interface MediaPlayerVolumeThumbProps extends SliderThumbProps {}

export interface MediaPlayerCaptionsButtonState extends MediaPlayerButtonState {
  /** Whether a captions or subtitles track is shown. */
  showing: boolean
}

export interface MediaPlayerCaptionsButtonProps extends MediaPlayerButtonProps<MediaPlayerCaptionsButtonState> {}

export interface MediaPlayerPictureInPictureButtonState extends MediaPlayerButtonState {
  /** Whether the video is in picture-in-picture. */
  pictureInPicture: boolean
}

export interface MediaPlayerPictureInPictureButtonProps extends MediaPlayerButtonProps<MediaPlayerPictureInPictureButtonState> {}

export interface MediaPlayerFullscreenButtonState extends MediaPlayerButtonState {
  /** Whether the player is fullscreen. */
  fullscreen: boolean
}

export interface MediaPlayerFullscreenButtonProps extends MediaPlayerButtonProps<MediaPlayerFullscreenButtonState> {}

export interface MediaPlayerErrorState {
  /** The media error. */
  error: MediaPlayerErrorCode | null
}

export interface MediaPlayerErrorProps extends PartProps<MediaPlayerErrorState> {
  ref?: HTMLDivElement | null | undefined
}

export interface MediaPlayerStatusProps extends PartProps<Record<string, never>> {}

export interface MediaPlayerTimeSpokenProps extends PartProps<Record<string, never>> {}

export interface MediaPlayerTimeDrawnProps extends PartProps<Record<string, never>> {}

export type {
  SliderControlProps as MediaPlayerSeekControlProps,
  SliderControlState as MediaPlayerSeekControlState,
  SliderControlProps as MediaPlayerVolumeControlProps,
  SliderControlState as MediaPlayerVolumeControlState,
  SliderTrackProps as MediaPlayerSeekTrackProps,
  SliderTrackState as MediaPlayerSeekTrackState,
  SliderTrackProps as MediaPlayerVolumeTrackProps,
  SliderTrackState as MediaPlayerVolumeTrackState,
  SliderIndicatorProps as MediaPlayerSeekIndicatorProps,
  SliderIndicatorState as MediaPlayerSeekIndicatorState,
  SliderIndicatorProps as MediaPlayerVolumeIndicatorProps,
  SliderIndicatorState as MediaPlayerVolumeIndicatorState,
} from '../slider/types'
