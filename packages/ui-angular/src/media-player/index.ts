import {
  MediaPlayerCaptionsButton,
  MediaPlayerControls,
  MediaPlayerError,
  MediaPlayerFullscreenButton,
  MediaPlayerMedia,
  MediaPlayerMuteButton,
  MediaPlayerPictureInPictureButton,
  MediaPlayerPlayButton,
  MediaPlayerRoot,
  MediaPlayerSeekBuffered,
  MediaPlayerSeekButton,
  MediaPlayerTime,
} from './parts'
import {
  MediaPlayerSeek,
  MediaPlayerSeekThumb,
  MediaPlayerVolume,
  MediaPlayerVolumeThumb,
} from './MediaPlayerSliders'
import { SliderControl, SliderIndicator, SliderTrack } from '../slider/parts'

export {
  MediaPlayerCaptionsButton,
  MediaPlayerControls,
  MediaPlayerError,
  MediaPlayerFullscreenButton,
  MediaPlayerMedia,
  MediaPlayerMuteButton,
  MediaPlayerPictureInPictureButton,
  MediaPlayerPlayButton,
  MediaPlayerRoot,
  MediaPlayerSeek,
  MediaPlayerSeekBuffered,
  MediaPlayerSeekButton,
  MediaPlayerSeekThumb,
  MediaPlayerTime,
  MediaPlayerVolume,
  MediaPlayerVolumeThumb,
}
// The Slider parts of the array are exported from this entry point too: an ahead-of-time
// compiler imports each directive of `imports: [MediaPlayer]` from the module the array came from.
export { SliderControl, SliderIndicator, SliderTrack }
export type {
  MediaPlayerActions,
  MediaPlayerCurrentTimeChangeEvent,
  MediaPlayerDurationChangeEvent,
  MediaPlayerErrorCode,
  MediaPlayerErrorEvent,
  MediaPlayerFullscreenChangeEvent,
  MediaPlayerLabels,
  MediaPlayerMutedChangeEvent,
  MediaPlayerPictureInPictureChangeEvent,
  MediaPlayerPlayErrorEvent,
  MediaPlayerPlaybackRateChangeEvent,
  MediaPlayerPlayingChangeEvent,
  MediaPlayerRootChangeEventDetails,
  MediaPlayerRootChangeEventReason,
  MediaPlayerRootState,
  MediaPlayerTextTrack,
  MediaPlayerTextTrackChangeEvent,
  MediaPlayerTextTracksChangeEvent,
  MediaPlayerVolumeChangeEvent,
} from './types'
export type {
  MediaPlayerCaptionsButtonState,
  MediaPlayerFullscreenButtonState,
  MediaPlayerMuteButtonState,
  MediaPlayerPictureInPictureButtonState,
  MediaPlayerPlayButtonState,
  MediaPlayerSeekButtonState,
} from './parts'
export type {
  MediaPlayerControlsState,
  MediaPlayerErrorState,
  MediaPlayerMediaState,
  MediaPlayerSeekBufferedState,
  MediaPlayerTimeState,
} from './parts'
export type {
  MediaPlayerSeekState,
  MediaPlayerSeekThumbState,
  MediaPlayerVolumeState,
  MediaPlayerVolumeThumbState,
} from './MediaPlayerSliders'

/**
 * Every part of the media player, for `imports: [MediaPlayer]`. The Seek's and the Volume's
 * Control, Track and Indicator are Slider's, which also match `hamurMediaPlayerSeekControl`,
 * `hamurMediaPlayerSeekTrack`, `hamurMediaPlayerSeekIndicator` and the `Volume` ones.
 */
export const MediaPlayer = [
  MediaPlayerRoot,
  MediaPlayerMedia,
  MediaPlayerControls,
  MediaPlayerPlayButton,
  MediaPlayerSeekButton,
  MediaPlayerSeek,
  SliderControl,
  SliderTrack,
  MediaPlayerSeekBuffered,
  SliderIndicator,
  MediaPlayerSeekThumb,
  MediaPlayerTime,
  MediaPlayerMuteButton,
  MediaPlayerVolume,
  MediaPlayerVolumeThumb,
  MediaPlayerCaptionsButton,
  MediaPlayerPictureInPictureButton,
  MediaPlayerFullscreenButton,
  MediaPlayerError,
] as const
