import { Component, signal } from '@angular/core'
import { DataTable } from '@hamur/ui-angular/data-table'
import { Virtualizer, VirtualizerItem, type VirtualizerRange } from '@hamur/ui-angular/virtualizer'

const COLUMNS = 40

@Component({
  selector: 'virtualizer-data-table-example',
  imports: [DataTable, Virtualizer, VirtualizerItem],
  template: `
    <div class="stack">
      <div class="virtualizer-table-scroller" style="height: 288px">
        <table
          hamurDataTableRoot
          class="data-table virtualizer-table"
          aria-label="Sensor readings"
          grid
          [rows]="rows"
          [style.width.px]="COLUMNS * 96"
        >
          <thead hamurDataTableHeader>
            <tr hamurDataTableRow>
              @for (column of columns; track column) {
                <th
                  hamurDataTableColumnHeader
                  [columnIndex]="column"
                  class="data-table-head virtualizer-table-head"
                >
                  {{ column === 0 ? 'Sensor' : 'Hour ' + column }}
                </th>
              }
            </tr>
          </thead>
          <tbody
            hamurVirtualizer
            layout="table"
            [scrollElement]="null"
            [itemHeight]="36"
            [columnCount]="COLUMNS"
            [columnWidth]="96"
            (rangeChange)="range.set($event)"
          >
            <ng-template hamurVirtualizerItem let-row>
              <tr hamurDataTableRow [value]="row" class="data-table-row">
                @for (column of columns; track column) {
                  @if (column === 0) {
                    <th
                      hamurDataTableRowHeader
                      [columnIndex]="column"
                      class="data-table-cell virtualizer-table-cell"
                    >
                      Sensor {{ row }}
                    </th>
                  } @else {
                    <td
                      hamurDataTableCell
                      [columnIndex]="column"
                      class="data-table-cell data-table-number virtualizer-table-cell"
                    >
                      {{ reading(row, column) }}
                    </td>
                  }
                }
              </tr>
            </ng-template>
          </tbody>
        </table>
      </div>
      <p class="muted">Rendered rows {{ range().start + 1 }} to {{ range().end }} of 1,000</p>
    </div>
  `,
})
export default class Example {
  readonly COLUMNS = COLUMNS
  columns = Array.from({ length: COLUMNS }, (_, index) => index)
  rows = Array.from({ length: 1000 }, (_, index) => index + 1)
  range = signal<VirtualizerRange>({ start: 0, end: 15 })

  reading(row: number, column: number) {
    return ((row * 31 + column * 17) % 900) + 100
  }
}
