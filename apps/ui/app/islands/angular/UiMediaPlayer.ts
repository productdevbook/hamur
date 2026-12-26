import { Component } from '@angular/core'
import {
  MediaPlayer,
  MediaPlayerCaptionsButton,
  MediaPlayerControls,
  MediaPlayerError,
  MediaPlayerFullscreenButton,
  MediaPlayerMedia,
  MediaPlayerMuteButton,
  MediaPlayerPictureInPictureButton,
  MediaPlayerPlayButton,
  MediaPlayerSeek,
  MediaPlayerSeekBuffered,
  MediaPlayerSeekButton,
  MediaPlayerSeekControl,
  MediaPlayerSeekIndicator,
  MediaPlayerSeekThumb,
  MediaPlayerSeekTrack,
  MediaPlayerTime,
  MediaPlayerVolume,
  MediaPlayerVolumeControl,
  MediaPlayerVolumeIndicator,
  MediaPlayerVolumeThumb,
  MediaPlayerVolumeTrack,
} from '@hamur/ui/angular/media-player/media-player'
import captions from '../../../../ui-examples/app/assets/media-player-captions.vtt'
import video from '../../../../ui-examples/app/assets/media-player-test-pattern.webm'

@Component({
  selector: 'ui-media-player-demo',
  imports: [
    MediaPlayer,
    MediaPlayerCaptionsButton,
    MediaPlayerControls,
    MediaPlayerError,
    MediaPlayerFullscreenButton,
    MediaPlayerMedia,
    MediaPlayerMuteButton,
    MediaPlayerPictureInPictureButton,
    MediaPlayerPlayButton,
    MediaPlayerSeek,
    MediaPlayerSeekBuffered,
    MediaPlayerSeekButton,
    MediaPlayerSeekControl,
    MediaPlayerSeekIndicator,
    MediaPlayerSeekThumb,
    MediaPlayerSeekTrack,
    MediaPlayerTime,
    MediaPlayerVolume,
    MediaPlayerVolumeControl,
    MediaPlayerVolumeIndicator,
    MediaPlayerVolumeThumb,
    MediaPlayerVolumeTrack,
  ],
  template: `
    <div uiMediaPlayer class="max-w-xl">
      <video uiMediaPlayerMedia [src]="video" playsinline preload="metadata">
        <track id="en" kind="captions" srclang="en" label="English" [src]="captions" />
      </video>
      <div uiMediaPlayerControls>
        <div uiMediaPlayerSeek>
          <div uiMediaPlayerSeekControl>
            <div uiMediaPlayerSeekTrack>
              <div uiMediaPlayerSeekBuffered></div>
              <div uiMediaPlayerSeekIndicator></div>
            </div>
            <div uiMediaPlayerSeekThumb></div>
          </div>
        </div>
        <button uiMediaPlayerPlayButton></button>
        <button uiMediaPlayerSeekButton [amount]="-10"></button>
        <button uiMediaPlayerSeekButton [amount]="10"></button>
        <button uiMediaPlayerMuteButton></button>
        <div uiMediaPlayerVolume>
          <div uiMediaPlayerVolumeControl>
            <div uiMediaPlayerVolumeTrack>
              <div uiMediaPlayerVolumeIndicator></div>
            </div>
            <div uiMediaPlayerVolumeThumb></div>
          </div>
        </div>
        <span class="me-auto inline-flex items-center gap-1 whitespace-nowrap">
          <time uiMediaPlayerTime></time>
          <span aria-hidden="true">/</span>
          <time uiMediaPlayerTime type="duration"></time>
        </span>
        <button uiMediaPlayerCaptionsButton></button>
        <button uiMediaPlayerPictureInPictureButton></button>
        <button uiMediaPlayerFullscreenButton></button>
      </div>
      <div uiMediaPlayerError></div>
    </div>
  `,
})
export default class Example {
  readonly video = video
  readonly captions = captions
}
