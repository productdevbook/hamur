import { Component, signal } from '@angular/core'
import { SearchField } from '@hamur/ui-angular/search-field'
import { SearchHighlight } from '@hamur/ui-angular/search-highlight'

const sections = [
  {
    title: 'Opening',
    text: [
      'Unlock the side door and light the oven first; it needs forty minutes to reach baking heat.',
      'Take the dough out of the cold room and let it rest on the bench, covered.',
    ],
  },
  {
    title: 'Counter',
    text: [
      'Count the float before the door opens and write the sum in the day book.',
      'Set out the bread baskets, the paper bags and the card reader.',
    ],
  },
  {
    title: 'Deliveries',
    text: [
      'Flour arrives on Tuesdays. Check each sack for tears before you sign.',
      'Put the newest sack at the back of the store, so the oldest is used first.',
    ],
  },
  {
    title: 'Closing',
    text: [
      'Turn off the oven, brush out the deck and leave its door ajar.',
      'Feed the starter, date the jar and return it to the cold room.',
    ],
  },
]

@Component({
  selector: 'search-highlight-example',
  imports: [SearchField, SearchHighlight],
  template: `
    <div hamurSearchHighlightRoot class="find-box" [caseSensitive]="matchCase()">
      <div class="find-bar">
        <div hamurSearchHighlightSearch class="find-field">
          <input
            hamurSearchFieldInput
            class="input find-input"
            aria-label="Find in the handbook"
            placeholder="Find, for example oven"
          />
          <button hamurSearchFieldClear class="find-clear">×</button>
        </div>
        <div hamurSearchHighlightCount class="find-count"></div>
        <button hamurSearchHighlightPrevious class="button find-step">↑</button>
        <button hamurSearchHighlightNext class="button find-step">↓</button>
      </div>
      <button
        type="button"
        class="button find-option"
        [attr.aria-pressed]="matchCase()"
        (click)="matchCase.set(!matchCase())"
      >
        Match case
      </button>
      <div
        hamurSearchHighlightContent
        class="find-document"
        role="region"
        aria-label="Handbook"
        tabindex="0"
      >
        @for (section of sections; track section.title) {
          <section>
            <h3>{{ section.title }}</h3>
            @for (paragraph of section.text; track paragraph) {
              <p>{{ paragraph }}</p>
            }
          </section>
        }
      </div>
    </div>
  `,
})
export default class Example {
  sections = sections
  matchCase = signal(false)
}
