import { Component, signal } from '@angular/core'
import {
  Virtualizer,
  VirtualizerItem,
  VirtualizerRow,
  type VirtualizerRange,
} from '@hamur/ui-angular/virtualizer'

@Component({
  selector: 'virtualizer-example',
  imports: [Virtualizer, VirtualizerItem, VirtualizerRow],
  template: `
    <div class="stack">
      <div
        hamurVirtualizer
        class="virtualizer-list"
        style="height: 280px"
        role="list"
        aria-label="Build log"
        tabindex="0"
        [items]="entries"
        [estimatedItemHeight]="52"
        (rangeChange)="range.set($event)"
      >
        <ng-template hamurVirtualizerItem let-entry let-props="props">
          <div [hamurVirtualizerRow]="props" role="listitem" class="virtualizer-row">
            <span class="virtualizer-row-meta"
              >#{{ entry }} · {{ levels[entry % levels.length] }}</span
            >
            <span>{{ messages[entry % messages.length] }}</span>
            @if (entry % 3 === 0) {
              <span class="virtualizer-row-meta">Took {{ (entry % 90) + 10 }} ms</span>
            }
          </div>
        </ng-template>
      </div>
      <p class="muted">Rendered rows {{ range().start + 1 }} to {{ range().end }} of 10,000</p>
    </div>
  `,
})
export default class Example {
  levels = ['info', 'warn', 'info', 'error']
  messages = [
    'Build started',
    'Restored 214 files from the cache of the previous run',
    'Tests passed',
    'The bundle grew by 1.2 kB; the largest chunk is still the date picker, which pulls in its calendar grid and the locale tables',
    'Deployed the preview',
    'Retrying the upload after a timeout from the storage service, attempt 2 of 3',
    'Lint found no problems',
  ]
  entries = Array.from({ length: 10000 }, (_, index) => index + 1)
  range = signal<VirtualizerRange>({ start: 0, end: 15 })
}
