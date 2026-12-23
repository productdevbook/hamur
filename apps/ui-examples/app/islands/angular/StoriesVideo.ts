import { Component } from '@angular/core'
import captions from '../../assets/media-player-captions.vtt'
import video from '../../assets/media-player-test-pattern.webm'
import { Stories } from '@hamur/ui-angular/stories'

@Component({
  selector: 'stories-video-example',
  imports: [Stories],
  template: `
    <div hamurStoriesRoot class="stories" aria-label="Lisbon" [count]="2">
      <div class="stories-chrome">
        <div hamurStoriesProgress class="stories-progress">
          <div hamurStoriesProgressSegment class="stories-segment" [index]="0"></div>
          <div hamurStoriesProgressSegment class="stories-segment" [index]="1"></div>
        </div>
        <div class="stories-controls">
          <button hamurStoriesAutoplayControl class="stories-control">
            <svg class="stories-icon-play" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3l8 5-8 5z" />
            </svg>
            <svg class="stories-icon-pause" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M5 3v10M11 3v10" />
            </svg>
          </button>
          <button hamurStoriesMuteButton class="stories-control">
            <svg class="stories-icon-volume" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 5.5a3.5 3.5 0 0 1 0 5" />
            </svg>
            <svg class="stories-icon-muted" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M8 3 5 6H2v4h3l3 3zM11 6l3 4M14 6l-3 4" />
            </svg>
          </button>
        </div>
      </div>
      <div hamurStoriesViewport class="stories-view">
        <div hamurStoriesItem class="stories-slide" [index]="0">
          <video class="stories-video" [src]="video" playsinline preload="auto">
            <track kind="captions" srclang="en" label="English" [src]="captions" default />
          </video>
        </div>
        <div
          hamurStoriesItem
          class="stories-slide stories-slide-tram"
          [index]="1"
          [duration]="4000"
        >
          <p class="stories-heading">After the clip</p>
          <p class="stories-text">A story without media lasts as long as its duration.</p>
        </div>
      </div>
      <button hamurStoriesPrevious class="stories-zone stories-zone-back"></button>
      <button hamurStoriesNext class="stories-zone stories-zone-forward"></button>
    </div>
  `,
})
export default class Example {
  captions = captions
  video = video
}
