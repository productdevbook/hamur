import { Component, signal } from '@angular/core'
import {
  Virtualizer,
  VirtualizerItem,
  VirtualizerRow,
  type VirtualizerRange,
} from '@hamur/ui-angular/virtualizer'

type Align = 'auto' | 'start' | 'center' | 'end'

const COUNT = 10000

@Component({
  selector: 'virtualizer-scroll-to-index-example',
  imports: [Virtualizer, VirtualizerItem, VirtualizerRow],
  template: `
    <div class="stack">
      <div class="virtualizer-controls">
        <label class="field">
          Row
          <input
            class="input"
            type="number"
            min="0"
            [max]="COUNT - 1"
            [value]="index()"
            (input)="setIndex($any($event.target).value)"
          />
        </label>
        <label class="field">
          Align
          <select class="input" (change)="align.set($any($event.target).value)">
            @for (value of aligns; track value) {
              <option [value]="value" [attr.selected]="value === align() ? '' : null">
                {{ value }}
              </option>
            }
          </select>
        </label>
        <button
          class="button"
          type="button"
          (click)="list.scrollToIndex(index(), { align: align() })"
        >
          Scroll
        </button>
      </div>
      <div
        hamurVirtualizer
        #list="hamurVirtualizer"
        class="virtualizer-list"
        style="height: 280px"
        role="list"
        aria-label="Rows"
        tabindex="0"
        [items]="rows"
        [estimatedItemHeight]="40"
        (rangeChange)="range.set($event)"
      >
        <ng-template hamurVirtualizerItem let-row let-props="props">
          <div
            [hamurVirtualizerRow]="props"
            role="listitem"
            class="virtualizer-row"
            [attr.data-row]="row"
          >
            <span>Row {{ row }}</span>
            @if (notes[row % notes.length]) {
              <span class="virtualizer-row-meta">{{ notes[row % notes.length] }}</span>
            }
          </div>
        </ng-template>
      </div>
      <p class="muted">Rendered rows {{ range().start }} to {{ range().end - 1 }}</p>
    </div>
  `,
})
export default class Example {
  readonly COUNT = COUNT
  aligns: Align[] = ['auto', 'start', 'center', 'end']
  rows = Array.from({ length: COUNT }, (_, index) => index)
  notes = ['', 'A second line of detail for this row.', '']
  index = signal(5000)
  align = signal<Align>('start')
  range = signal<VirtualizerRange>({ start: 0, end: 15 })

  setIndex(value: string) {
    this.index.set(Math.min(COUNT - 1, Math.max(0, Number(value) || 0)))
  }
}
