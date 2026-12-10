import { Component, signal } from '@angular/core'
import { GridList } from '@hamur/ui-angular/grid-list'

@Component({
  selector: 'grid-list-multiple-example',
  imports: [GridList],
  template: `
    <div class="stack">
      <div
        hamurGridListRoot
        class="grid-list"
        aria-label="Recipients"
        selectable
        multiple
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        @for (person of people; track person.value) {
          <div
            hamurGridListItem
            [value]="person.value"
            [disabled]="!!person.away"
            class="grid-list-item"
          >
            <div hamurGridListItemContent class="grid-list-cell">
              <span hamurGridListItemIndicator keepMounted class="grid-list-check">
                <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                  <path d="M3 8.5l3.5 3.5 6.5-8" />
                </svg>
              </span>
              <span class="grid-list-body">
                <span hamurGridListItemText class="grid-list-text">{{ person.name }}</span>
                <span hamurGridListItemDescription class="grid-list-description">{{
                  person.away ? 'Away until Monday' : person.email
                }}</span>
              </span>
            </div>
          </div>
        }
      </div>
      <p class="muted">Selected: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  readonly people: { value: string; name: string; email: string; away?: boolean }[] = [
    { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
    { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
    { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
    { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
    { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
  ]
  value = signal<string[]>(['ada'])
}
