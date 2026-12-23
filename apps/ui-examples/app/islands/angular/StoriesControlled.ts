import { Component, signal } from '@angular/core'
import { Stories } from '@hamur/ui-angular/stories'

@Component({
  selector: 'stories-controlled-example',
  imports: [Stories],
  template: `
    <div class="stories-column">
      <div
        hamurStoriesRoot
        class="stories"
        aria-label="Lisbon"
        [count]="stories.length"
        [value]="value()"
        [playing]="playing()"
        (valueChange)="onValueChange($event)"
        (playingChange)="playing.set($event.playing)"
        (complete)="note.set('the end')"
      >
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
            >
              <p class="stories-heading">{{ story.title }}</p>
              <p class="stories-text">{{ story.text }}</p>
            </div>
          }
        </div>
        <button hamurStoriesPrevious class="stories-zone stories-zone-back"></button>
        <button hamurStoriesNext class="stories-zone stories-zone-forward"></button>
      </div>
      <div class="stories-buttons">
        <button type="button" class="button" (click)="value.set(0)">Start over</button>
        <button type="button" class="button" (click)="playing.set(!playing())">
          {{ playing() ? 'Stop playing' : 'Resume' }}
        </button>
      </div>
      <p class="stories-state">Story {{ value() + 1 }} of 3 · {{ note() }}</p>
    </div>
  `,
})
export default class Example {
  stories = [
    { title: 'Dusk at the harbor', text: 'The last ferry leaves at half past nine.', look: 'dusk' },
    { title: 'Trams of the old town', text: 'Line 28 climbs past the cathedral.', look: 'tram' },
    { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
  ]
  value = signal(0)
  playing = signal(true)
  note = signal('none yet')
  onValueChange(event: { value: number; details: { reason: string } }) {
    this.value.set(event.value)
    this.note.set(event.details.reason)
  }
}
