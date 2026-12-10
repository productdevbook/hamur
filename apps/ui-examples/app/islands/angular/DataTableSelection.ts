import { Component, signal } from '@angular/core'
import { DataTable } from '@hamur/ui-angular/data-table'

@Component({
  selector: 'data-table-selection-example',
  imports: [DataTable],
  template: `
    <div class="stack">
      <table
        hamurDataTableRoot
        class="data-table"
        aria-label="Recipients"
        selectable
        multiple
        [value]="value()"
        (valueChange)="value.set($event.value)"
      >
        <thead hamurDataTableHeader>
          <tr hamurDataTableRow>
            <th hamurDataTableColumnHeader class="data-table-head data-table-check-column">
              <span hamurDataTableSelectAllCheckbox class="data-table-checkbox">
                <span hamurDataTableCheckboxIndicator class="data-table-check">
                  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                    <path class="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                    <path class="data-table-check-dash" d="M4 8h8" />
                  </svg>
                </span>
              </span>
            </th>
            <th hamurDataTableColumnHeader class="data-table-head">Name</th>
            <th hamurDataTableColumnHeader class="data-table-head">Email</th>
          </tr>
        </thead>
        <tbody hamurDataTableBody>
          @for (person of people; track person.value) {
            <tr
              hamurDataTableRow
              [value]="person.value"
              [disabled]="!!person.away"
              class="data-table-row"
            >
              <td hamurDataTableCell class="data-table-cell data-table-check-column">
                <span hamurDataTableRowCheckbox class="data-table-checkbox">
                  <span hamurDataTableCheckboxIndicator class="data-table-check">
                    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
                      <path class="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
                      <path class="data-table-check-dash" d="M4 8h8" />
                    </svg>
                  </span>
                </span>
              </td>
              <th hamurDataTableRowHeader class="data-table-cell">{{ person.name }}</th>
              <td hamurDataTableCell class="data-table-cell">
                {{ person.away ? 'Away until Monday' : person.email }}
              </td>
            </tr>
          }
        </tbody>
      </table>
      <p class="muted">Selected: {{ value().join(', ') || 'none' }}</p>
    </div>
  `,
})
export default class Example {
  readonly people: { value: string; name: string; email: string; away?: boolean }[] = [
    { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
    { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
    { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
    { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
    { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
  ]
  value = signal<string[]>(['ada'])
}
