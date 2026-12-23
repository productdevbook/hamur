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
  MediaPlayerSeek,
  MediaPlayerSeekBuffered,
  MediaPlayerSeekButton,
  MediaPlayerSeekThumb,
  MediaPlayerTime,
  MediaPlayerVolume,
  MediaPlayerVolumeThumb,
} from '../../../../src/media-player'
import { Slider } from '../slider'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string): PartDef => ({
  kind: 'part',
  directive,
  tag,
  outputs: {},
})

const sliderOutputs: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
}

export const MediaPlayer = {
  Root: {
    kind: 'part',
    directive: MediaPlayerRoot,
    tag: 'div',
    rename: { duration: 'fallbackDuration' },
    outputs: {
      onVolumeChange: ['volumeChange', (event) => [event.volume, event.details]],
      onMutedChange: ['mutedChange', (event) => [event.muted, event.details]],
      onPlaybackRateChange: ['playbackRateChange', (event) => [event.playbackRate, event.details]],
      onTextTrackChange: ['textTrackChange', (event) => [event.textTrack, event.details]],
      onTextTracksChange: ['textTracksChange', (event) => [event.textTracks, event.details]],
      onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
      onCurrentTimeChange: ['currentTimeChange', (event) => [event.currentTime, event.details]],
      onFullscreenChange: ['fullscreenChange', (event) => [event.fullscreen, event.details]],
      onPictureInPictureChange: [
        'pictureInPictureChange',
        (event) => [event.pictureInPicture, event.details],
      ],
      onDurationChange: ['durationChange', (event) => [event.duration, event.details]],
      onPlayError: ['playError', (event) => [event.error, event.details]],
      onError: ['error', (event) => [event.error, event.details]],
    },
  } satisfies PartDef,
  Media: part(MediaPlayerMedia, 'video'),
  Controls: part(MediaPlayerControls, 'div'),
  PlayButton: part(MediaPlayerPlayButton, 'button'),
  SeekButton: part(MediaPlayerSeekButton, 'button'),
  Seek: { ...part(MediaPlayerSeek, 'div'), outputs: sliderOutputs },
  SeekControl: Slider.Control,
  SeekTrack: Slider.Track,
  SeekBuffered: part(MediaPlayerSeekBuffered, 'div'),
  SeekIndicator: Slider.Indicator,
  SeekThumb: part(MediaPlayerSeekThumb, 'div'),
  Time: part(MediaPlayerTime, 'time'),
  MuteButton: part(MediaPlayerMuteButton, 'button'),
  Volume: { ...part(MediaPlayerVolume, 'div'), outputs: sliderOutputs },
  VolumeControl: Slider.Control,
  VolumeTrack: Slider.Track,
  VolumeIndicator: Slider.Indicator,
  VolumeThumb: part(MediaPlayerVolumeThumb, 'div'),
  CaptionsButton: part(MediaPlayerCaptionsButton, 'button'),
  PictureInPictureButton: part(MediaPlayerPictureInPictureButton, 'button'),
  FullscreenButton: part(MediaPlayerFullscreenButton, 'button'),
  Error: part(MediaPlayerError, 'div'),
}
