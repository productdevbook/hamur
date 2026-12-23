import { Component } from '@angular/core'
import { AlphabetIndex } from '@hamur/ui-angular/alphabet-index'

@Component({
  selector: 'alphabet-index-greek-example',
  imports: [AlphabetIndex],
  template: `
    <div
      hamurAlphabetIndexRoot
      class="alphabet-index-frame"
      lang="el"
      [labels]="{ list: 'Αλφαβητικό ευρετήριο' }"
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Επαφές" tabindex="0">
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
    Α: ['Αθηνά', 'Αλέξανδρος'],
    Β: ['Βασίλης', 'Βέρα'],
    Γ: ['Γιώργος', 'Γεωργία'],
    Δ: ['Δήμητρα', 'Διονύσης'],
    Ε: ['Ελένη', 'Ευγενία'],
    Ζ: ['Ζωή'],
    Η: ['Ηλίας', 'Ηρώ'],
    Θ: ['Θανάσης', 'Θεοδώρα'],
    Ι: ['Ιωάννα'],
    Κ: ['Κώστας', 'Κατερίνα'],
    Λ: ['Λευτέρης'],
    Μ: ['Μαρία', 'Μιχάλης'],
    Ν: ['Νίκος'],
    Π: ['Παύλος', 'Πηνελόπη'],
    Σ: ['Σοφία', 'Στέλιος'],
    Τ: ['Τάσος'],
    Φ: ['Φωτεινή'],
    Χ: ['Χριστίνα', 'Χρήστος'],
  }
  groups = Object.entries(this.names)
  letters = [...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ']
}
