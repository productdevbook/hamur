import type {
  MediaPlayerActions,
  MediaPlayerChangeEventDetails,
  MediaPlayerChangeReason,
  MediaPlayerError as MediaPlayerErrorCode,
  MediaPlayerLabels,
  MediaPlayerRootState as CoreMediaPlayerRootState,
  MediaPlayerTextTrack,
} from '@hamur/ui-core'

export type { MediaPlayerActions, MediaPlayerErrorCode, MediaPlayerLabels, MediaPlayerTextTrack }

export interface MediaPlayerRootState extends CoreMediaPlayerRootState {}

export type MediaPlayerRootChangeEventReason = MediaPlayerChangeReason
export type MediaPlayerRootChangeEventDetails = MediaPlayerChangeEventDetails

export interface MediaPlayerVolumeChangeEvent {
  volume: number
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerMutedChangeEvent {
  muted: boolean
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerPlaybackRateChangeEvent {
  playbackRate: number
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerTextTrackChangeEvent {
  textTrack: string | null
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerTextTracksChangeEvent {
  textTracks: readonly MediaPlayerTextTrack[]
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerPlayingChangeEvent {
  playing: boolean
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerCurrentTimeChangeEvent {
  currentTime: number
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerFullscreenChangeEvent {
  fullscreen: boolean
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerPictureInPictureChangeEvent {
  pictureInPicture: boolean
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerDurationChangeEvent {
  duration: number
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerPlayErrorEvent {
  error: unknown
  details: MediaPlayerRootChangeEventDetails
}
export interface MediaPlayerErrorEvent {
  error: MediaPlayerErrorCode
  details: MediaPlayerRootChangeEventDetails
}
