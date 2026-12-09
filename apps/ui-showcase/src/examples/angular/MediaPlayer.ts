import { Component } from '@angular/core'
import { MediaPlayer } from '@hamur/ui-angular/media-player'
import captions from '../../assets/media-player-captions.vtt?no-inline'
import video from '../../assets/media-player-test-pattern.webm'

@Component({
  selector: 'media-player-example',
  imports: [MediaPlayer],
  template: `
    <div hamurMediaPlayerRoot class="media-player">
      <video
        hamurMediaPlayerMedia
        class="media-player-media"
        [src]="video"
        playsinline
        preload="metadata"
      >
        <track id="en" kind="captions" srclang="en" label="English" [src]="captions" />
      </video>
      <div hamurMediaPlayerControls class="media-player-controls">
        <div hamurMediaPlayerSeek class="media-player-seek">
          <div hamurMediaPlayerSeekControl class="media-player-control">
            <div hamurMediaPlayerSeekTrack class="media-player-track">
              <div hamurMediaPlayerSeekBuffered class="media-player-buffered"></div>
              <div hamurMediaPlayerSeekIndicator class="media-player-indicator"></div>
              <div hamurMediaPlayerSeekThumb class="media-player-thumb"></div>
            </div>
          </div>
        </div>
        <button hamurMediaPlayerPlayButton class="media-player-button">
          <svg class="media-player-icon-play" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 4v16l14-8z" />
          </svg>
          <svg class="media-player-icon-pause" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M7 4v16M17 4v16" />
          </svg>
        </button>
        <button hamurMediaPlayerSeekButton class="media-player-button" [amount]="-10">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
          </svg>
        </button>
        <button hamurMediaPlayerSeekButton class="media-player-button" [amount]="10">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5" />
          </svg>
        </button>
        <button hamurMediaPlayerMuteButton class="media-player-button">
          <svg class="media-player-icon-volume" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4zM16 9a5 5 0 0 1 0 6" />
          </svg>
          <svg class="media-player-icon-muted" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5 6 9H3v6h3l5 4zM22 9l-6 6M16 9l6 6" />
          </svg>
        </button>
        <div hamurMediaPlayerVolume class="media-player-volume">
          <div hamurMediaPlayerVolumeControl class="media-player-control">
            <div hamurMediaPlayerVolumeTrack class="media-player-track">
              <div hamurMediaPlayerVolumeIndicator class="media-player-indicator"></div>
              <div hamurMediaPlayerVolumeThumb class="media-player-thumb"></div>
            </div>
          </div>
        </div>
        <time hamurMediaPlayerTime class="media-player-time"></time>
        <time hamurMediaPlayerTime class="media-player-time" type="duration"></time>
        <button hamurMediaPlayerCaptionsButton class="media-player-button">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 5h18v14H3zM7 15h4M15 15h2M7 11h2M13 11h4" />
          </svg>
        </button>
        <button hamurMediaPlayerPictureInPictureButton class="media-player-button">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 10V4H3v14h7M13 13h8v7h-8z" />
          </svg>
        </button>
        <button hamurMediaPlayerFullscreenButton class="media-player-button">
          <svg class="media-player-icon-enter" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5" />
          </svg>
          <svg class="media-player-icon-exit" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M8 3v5H3M16 3v5h5M3 16h5v5M21 16h-5v5" />
          </svg>
        </button>
      </div>
      <div hamurMediaPlayerError class="media-player-error"></div>
    </div>
  `,
})
export class Example {
  readonly captions = captions
  readonly video = video
}
