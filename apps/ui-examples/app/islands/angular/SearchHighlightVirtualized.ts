import { Component, viewChild } from '@angular/core'
import { SearchField } from '@hamur/ui-angular/search-field'
import { SearchHighlight } from '@hamur/ui-angular/search-highlight'
import { Virtualizer, VirtualizerItem, VirtualizerRow } from '@hamur/ui-angular/virtualizer'

const requests = ['GET /', 'GET /assets/app.js', 'POST /api/session', 'GET /api/projects']
const rows = Array.from({ length: 10000 }, (_, index) => index)
const line = (index: number) =>
  `${index + 1} ${requests[index % requests.length]} ${index % 997 === 996 ? 500 : 200}`

@Component({
  selector: 'search-highlight-virtualized-example',
  imports: [SearchField, SearchHighlight, Virtualizer, VirtualizerItem, VirtualizerRow],
  template: `
    <div hamurSearchHighlightRoot class="find-box" [source]="source">
      <div class="find-bar">
        <div hamurSearchHighlightSearch class="find-field">
          <input
            hamurSearchFieldInput
            class="input find-input"
            aria-label="Find in the requests"
            placeholder="Find, for example 500"
          />
          <button hamurSearchFieldClear class="find-clear">×</button>
        </div>
        <div hamurSearchHighlightCount class="find-count"></div>
        <button hamurSearchHighlightPrevious class="button find-step">↑</button>
        <button hamurSearchHighlightNext class="button find-step">↓</button>
      </div>
      <div hamurSearchHighlightContent>
        <div
          hamurVirtualizer
          #list="hamurVirtualizer"
          class="find-log"
          style="height: 240px"
          role="list"
          aria-label="Server requests"
          tabindex="0"
          [items]="rows"
          [estimatedItemHeight]="24"
        >
          <ng-template hamurVirtualizerItem let-row let-props="props">
            <div [hamurVirtualizerRow]="props" role="listitem" class="find-row">
              {{ line(row) }}
            </div>
          </ng-template>
        </div>
      </div>
    </div>
  `,
})
export default class Example {
  rows = rows
  line = line
  list = viewChild.required<Virtualizer>('list')
  source = {
    count: rows.length,
    getText: line,
    scrollToIndex: (index: number) => this.list().scrollToIndex(index, { align: 'center' }),
  }
}
