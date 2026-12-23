import { Component, signal } from '@angular/core'
import { Dialog } from '@hamur/ui-angular/dialog'
import { Stories } from '@hamur/ui-angular/stories'

@Component({
  selector: 'stories-dialog-example',
  imports: [Dialog, Stories],
  template: `
    <ng-container hamurDialogRoot [open]="open()" (openChange)="open.set($event.open)">
      <div class="stories-tray">
        @for (each of people; track each.name) {
          <button
            type="button"
            class="stories-avatar"
            [attr.aria-label]="'Stories by ' + each.name"
            [attr.data-seen]="allSeen(each) ? '' : null"
            (click)="show($index)"
          >
            {{ each.name }}
          </button>
        }
      </div>
      <ng-template hamurDialogPortal>
        <div hamurDialogBackdrop class="stories-backdrop"></div>
        <div hamurDialogPopup class="stories-popup">
          <h2 hamurDialogTitle class="stories-title">Stories</h2>
          @for (person of [people[current()]]; track person.name) {
            <div
              hamurStoriesRoot
              class="stories"
              [attr.aria-label]="person.name"
              [count]="person.stories.length"
              [defaultValue]="firstUnseen(person)"
              (itemSeen)="see(person.stories[$event.value].title)"
              (complete)="onComplete()"
              (startReached)="onStartReached()"
            >
              <div class="stories-chrome">
                <div hamurStoriesProgress class="stories-progress">
                  @for (story of person.stories; track story.title) {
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
                @for (story of person.stories; track story.title) {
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
          }
          <button hamurDialogClose class="button">Close</button>
        </div>
      </ng-template>
    </ng-container>
  `,
})
export default class Example {
  people = [
    {
      name: 'Ana',
      stories: [
        { title: 'Dusk at the harbor', text: 'The last ferry leaves late.', look: 'dusk' },
        { title: 'Trams of the old town', text: 'Line 28 climbs the hill.', look: 'tram' },
      ],
    },
    {
      name: 'Bo',
      stories: [
        { title: 'Market morning', text: 'Stalls open at seven.', look: 'market' },
        { title: 'Lanterns by the river', text: 'The night market closes at one.', look: 'dusk' },
      ],
    },
  ]
  open = signal(false)
  current = signal(0)
  seen = signal<string[]>([])
  allSeen(person: { stories: { title: string }[] }) {
    return person.stories.every((story) => this.seen().includes(story.title))
  }
  firstUnseen(person: { stories: { title: string }[] }) {
    return Math.max(
      0,
      person.stories.findIndex((story) => !this.seen().includes(story.title)),
    )
  }
  show(index: number) {
    this.current.set(index)
    this.open.set(true)
  }
  see(title: string) {
    this.seen.update((all) => [...all, title])
  }
  onComplete() {
    if (this.current() < this.people.length - 1) this.current.set(this.current() + 1)
    else this.open.set(false)
  }
  onStartReached() {
    this.current.set(Math.max(0, this.current() - 1))
  }
}
