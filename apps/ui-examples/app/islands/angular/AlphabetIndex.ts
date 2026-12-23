import { Component } from '@angular/core'
import { AlphabetIndex } from '@hamur/ui-angular/alphabet-index'

@Component({
  selector: 'alphabet-index-example',
  imports: [AlphabetIndex],
  template: `
    <div
      hamurAlphabetIndexRoot
      class="alphabet-index-frame"
    >
      <div class="alphabet-index-scroller" role="region" aria-label="Contacts" tabindex="0">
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
    A: ['Ada Archer', 'Alan Ames', 'Amara Aziz'],
    B: ['Barbara Bell', 'Bo Berg'],
    C: ['Carol Chen', 'Cem Can', 'Cora Cole'],
    D: ['Dana Diaz', 'Dilan Demir'],
    E: ['Edsger Ek', 'Elif Er'],
    F: ['Femi Falade', 'Freya Frost'],
    G: ['Grace Gray', 'Guido Gale'],
    H: ['Hana Haas', 'Hugo Holm'],
    J: ['Joan Jay', 'Jun Jimenez'],
    K: ['Katherine Kaya', 'Ken Kato', 'Kim Krol'],
    L: ['Lin Lopez', 'Lucia Lund'],
    M: ['Margaret Moss', 'Mina Mori'],
    N: ['Nadia Noor', 'Niklaus Nash'],
    O: ['Omar Ozturk'],
    P: ['Priya Patel', 'Pedro Paz'],
    R: ['Radia Rahman', 'Rosa Ruiz'],
    S: ['Sam Sato', 'Sophie Sand', 'Sven Strom'],
    T: ['Tara Tan', 'Tim Torres'],
    V: ['Vera Voss'],
    Y: ['Yuki Yilmaz'],
    Z: ['Zoe Zane'],
  }
  groups = Object.entries(this.names)
  letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
}
