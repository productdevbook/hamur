import { Component } from '@angular/core'
import { AlphabetIndex } from '@hamur/ui-angular/alphabet-index'

@Component({
  selector: 'alphabet-index-sticky-example',
  imports: [AlphabetIndex],
  template: `
    <div
      hamurAlphabetIndexRoot
      class="alphabet-index-frame alphabet-index-stuck"
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Cities" tabindex="0">
        <div class="alphabet-index-bar">Cities</div>
        @for (group of groups; track group[0]) {
          <div hamurAlphabetIndexSection [value]="group[0]">
            <h3 class="alphabet-index-heading">{{ group[0] }}</h3>
            <ul class="alphabet-index-names">
              @for (name of group[1]; track name) {
                <li>{{ name }}</li>
              }
            </ul>
          </div>
        }
      </div>
      <div hamurAlphabetIndexList class="alphabet-index-list">
        @for (letter of letters; track letter) {
          <button
            hamurAlphabetIndexItem
            class="alphabet-index-item"
            [value]="letter"
            [disabled]="!names[letter]"
          >
            {{ letter }}
          </button>
        }
      </div>
      <div hamurAlphabetIndexBubble class="alphabet-index-bubble"></div>
    </div>
  `,
})
export default class Example {
  names: Record<string, string[]> = {
    A: ['Accra', 'Amman', 'Athens'],
    B: ['Baku', 'Bergen', 'Bogota'],
    C: ['Cairo', 'Cusco', 'Cork'],
    D: ['Dakar', 'Delhi', 'Dublin'],
    E: ['Essen', 'Evora'],
    F: ['Fez', 'Florence'],
    H: ['Hanoi', 'Helsinki'],
    I: ['Izmir', 'Innsbruck'],
    K: ['Kigali', 'Kyoto'],
    L: ['Lagos', 'Lima', 'Lisbon'],
    M: ['Malmo', 'Manila', 'Montreal'],
  }
  groups = Object.entries(this.names)
  letters = [...'ABCDEFGHIJKLM']
}
