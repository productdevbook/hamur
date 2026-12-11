import { Component } from '@angular/core'
import { MediaPlayer } from '@hamur/ui-angular/media-player'
import tone from '../../assets/media-player-tone.webm'

@Component({
  selector: 'media-player-audio-example',
  imports: [MediaPlayer],
  template: `
    <div hamurMediaPlayerRoot class="media-player media-player-audio" aria-label="Test tone">
      <audio hamurMediaPlayerMedia [src]="tone" preload="metadata"></audio>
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
        <time hamurMediaPlayerTime class="media-player-time"></time>
        <time hamurMediaPlayerTime class="media-player-time" type="duration"></time>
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
      </div>
      <div hamurMediaPlayerError class="media-player-error"></div>
    </div>
  `,
})
export default class Example {
  readonly tone = tone
}
