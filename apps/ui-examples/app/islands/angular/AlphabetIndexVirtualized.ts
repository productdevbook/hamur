import { Component } from '@angular/core'
import { AlphabetIndex } from '@hamur/ui-angular/alphabet-index'
import {
  Virtualizer,
  VirtualizerGroupHeader,
  VirtualizerItem,
  VirtualizerRow,
} from '@hamur/ui-angular/virtualizer'

const firstNames = ['Alex', 'Kim', 'Noor', 'Robin', 'Sam']
const groups = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => ({
  letter,
  items: Array.from({ length: 40 }, (_, index) => `${letter}. ${firstNames[index % 5]} ${index + 1}`),
}))

@Component({
  selector: 'alphabet-index-virtualized-example',
  imports: [AlphabetIndex, Virtualizer, VirtualizerGroupHeader, VirtualizerItem, VirtualizerRow],
  template: `
    <div hamurAlphabetIndexRoot class="alphabet-index-frame">
      <div
        hamurVirtualizer
        class="alphabet-index-scroller"
        style="height: 498px"
        role="region"
        aria-label="1,040 contacts"
        tabindex="0"
        [items]="groups"
        [itemHeight]="36"
        [estimatedGroupHeaderHeight]="32"
        [getGroupKey]="getGroupKey"
      >
        <ng-template hamurVirtualizerGroupHeader let-group let-props="props">
          <h3 [hamurVirtualizerRow]="props" class="alphabet-index-heading">{{ $any(group).letter }}</h3>
        </ng-template>
        <ng-template hamurVirtualizerItem let-name let-props="props">
          <div [hamurVirtualizerRow]="props" class="alphabet-index-row">{{ name }}</div>
        </ng-template>
      </div>
      <div hamurAlphabetIndexList class="alphabet-index-list">
        @for (group of groups; track group.letter) {
          <button hamurAlphabetIndexItem class="alphabet-index-item" [value]="group.letter">
            {{ group.letter }}
          </button>
        }
      </div>
      <div hamurAlphabetIndexBubble class="alphabet-index-bubble"></div>
    </div>
  `,
})
export default class Example {
  groups = groups
  getGroupKey = (group: unknown) => (group as (typeof groups)[number]).letter
}
