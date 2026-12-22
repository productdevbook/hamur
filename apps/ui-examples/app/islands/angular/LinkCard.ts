import { Component, signal } from '@angular/core'
import { LinkCard } from '@hamur/ui-angular/link-card'

@Component({
  selector: 'link-card-example',
  imports: [LinkCard],
  template: `
    <ul class="link-card-list">
      @for (card of cards; track card.id) {
        <li hamurLinkCardRoot class="link-card">
          <span class="link-card-media" aria-hidden="true"></span>
          <h3 class="link-card-title">
            <a hamurLinkCardLink class="link-card-link" [href]="'#' + card.id">{{ card.title }}</a>
          </h3>
          <p class="link-card-text">{{ card.text }}</p>
          <div
            class="link-card-chart"
            role="img"
            aria-label="Reads this week, rising"
            (click)="$event.preventDefault()"
            (auxclick)="$event.preventDefault()"
          >
            @for (value of card.reads; track $index) {
              <span [style.height.%]="value * 10"></span>
            }
          </div>
          <div class="link-card-actions">
            <a class="link-card-author" [href]="'#' + card.id + '-author'">{{ card.author }}</a>
            <button
              type="button"
              class="button"
              [attr.aria-pressed]="saved().includes(card.id)"
              (click)="toggle(card.id)"
            >
              Save
            </button>
          </div>
        </li>
      }
    </ul>
  `,
})
export default class Example {
  cards = [
    {
      id: 'tides',
      title: 'Reading a tide table',
      text: 'Heights are measured from chart datum, so a low figure can still leave water over the bar.',
      author: 'Nermin Aydın',
      reads: [3, 5, 4, 7, 9],
    },
    {
      id: 'sourdough',
      title: 'A starter that survives a holiday',
      text: 'Feed it, chill it and leave it alone: ten days in the fridge do it no harm.',
      author: 'Jonas Weber',
      reads: [2, 2, 4, 5, 6],
    },
  ]
  saved = signal<string[]>([])
  toggle(id: string) {
    this.saved.update((ids) =>
      ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id],
    )
  }
}
