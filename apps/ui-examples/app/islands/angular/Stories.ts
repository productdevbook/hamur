import { Component } from '@angular/core'
import { Stories } from '@hamur/ui-angular/stories'

@Component({
  selector: 'stories-example',
  imports: [Stories],
  template: `
    <div hamurStoriesRoot class="stories" aria-label="Lisbon" [count]="stories.length">
      <div class="stories-chrome">
        <div hamurStoriesProgress class="stories-progress">
          @for (story of stories; track story.title) {
            <div hamurStoriesProgressSegment class="stories-segment" [index]="$index"></div>
          }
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
        </div>
      </div>
      <div hamurStoriesViewport class="stories-view">
        @for (story of stories; track story.title) {
          <div
            hamurStoriesItem
            [class]="'stories-slide stories-slide-' + story.look"
            [index]="$index"
            [duration]="story.duration"
          >
            <p class="stories-heading">{{ story.title }}</p>
            <p class="stories-text">{{ story.text }}</p>
            @if (story.link) {
              <a class="stories-link" href="#route">{{ story.link }}</a>
            }
          </div>
        }
      </div>
      <button hamurStoriesPrevious class="stories-zone stories-zone-back"></button>
      <button hamurStoriesNext class="stories-zone stories-zone-forward"></button>
    </div>
  `,
})
export default class Example {
  stories: { title: string; text: string; look: string; duration?: number; link?: string }[] = [
    { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
    { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
    {
      title: 'Market morning',
      text: 'Stalls open at seven, the fish is gone by ten.',
      look: 'market',
      duration: 8000,
      link: 'See the stalls',
    },
  ]
}
