import { Component, computed, signal } from '@angular/core'
import { DataTable, type DataTableSort } from '@hamur/ui-angular/data-table'

interface Member {
  value: string
  name: string
  role: string
  email: string
}

const members: Member[] = [
  { value: 'grace', name: 'Grace Hopper', role: 'Editor', email: 'grace@example.com' },
  { value: 'ada', name: 'Ada Lovelace', role: 'Admin', email: 'ada@example.com' },
  { value: 'katherine', name: 'Katherine Johnson', role: 'Viewer', email: 'katherine@example.com' },
  { value: 'alan', name: 'Alan Turing', role: 'Editor', email: 'alan@example.com' },
]

@Component({
  selector: 'data-table-example',
  imports: [DataTable],
  template: `
    <table
      hamurDataTableRoot
      class="data-table"
      [sort]="sorting()"
      (sortChange)="sorting.set($event.value)"
    >
      <caption hamurDataTableCaption class="data-table-caption">
        Members
        <span class="sr-only"> (column headers with buttons are sortable)</span>
      </caption>
      <thead hamurDataTableHeader>
        <tr hamurDataTableRow>
          <th hamurDataTableColumnHeader column="name" class="data-table-head">
            <button hamurDataTableSortTrigger class="data-table-sort">
              Name
              <span hamurDataTableSortIndicator class="data-table-sort-indicator"></span>
            </button>
          </th>
          <th hamurDataTableColumnHeader column="role" class="data-table-head">
            <button hamurDataTableSortTrigger class="data-table-sort">
              Role
              <span hamurDataTableSortIndicator class="data-table-sort-indicator"></span>
            </button>
          </th>
          <th hamurDataTableColumnHeader class="data-table-head">Email</th>
        </tr>
      </thead>
      <tbody hamurDataTableBody>
        @for (member of rows(); track member.value) {
          <tr hamurDataTableRow [value]="member.value" class="data-table-row">
            <th hamurDataTableRowHeader class="data-table-cell">{{ member.name }}</th>
            <td hamurDataTableCell class="data-table-cell">{{ member.role }}</td>
            <td hamurDataTableCell class="data-table-cell">
              <a class="data-table-link" [href]="'mailto:' + member.email">{{ member.email }}</a>
            </td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export default class Example {
  sorting = signal<DataTableSort>(null)
  // The table holds the sort only; the app orders its rows.
  rows = computed(() => {
    const current = this.sorting()
    if (!current) {
      return members
    }
    const column = current.column as 'name' | 'role'
    const order = current.direction === 'ascending' ? 1 : -1
    return members.toSorted((a, b) => a[column].localeCompare(b[column]) * order)
  })
}
