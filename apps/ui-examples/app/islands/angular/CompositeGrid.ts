import { Component, signal } from '@angular/core'
import { Composite } from '@hamur/ui-angular/composite'

@Component({
  selector: 'composite-grid-example',
  imports: [Composite],
  template: `
    <div class="stack">
      <div
        hamurCompositeRoot
        class="composite-grid"
        role="grid"
        aria-label="Alignment"
        [cols]="3"
        [loopFocus]="false"
        enableHomeAndEndKeys
        [defaultHighlightedIndex]="4"
        (highlightedIndexChange)="align.set($event.index)"
      >
        @for (row of rows; track $index; let r = $index) {
          <div class="composite-row" role="row">
            @for (cell of row; track cell; let c = $index) {
              <div
                hamurCompositeItem
                class="composite-cell"
                role="gridcell"
                [attr.aria-label]="cell"
                [attr.aria-selected]="align() === r * 3 + c"
              ></div>
            }
          </div>
        }
      </div>
      <p class="muted">Alignment: {{ cells[align()] }}</p>
    </div>
  `,
})
export default class Example {
  rows = [
    ['Top left', 'Top', 'Top right'],
    ['Left', 'Center', 'Right'],
    ['Bottom left', 'Bottom', 'Bottom right'],
  ]
  cells = this.rows.flat()
  align = signal(4)
}
