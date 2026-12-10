import { createMemo, createSignal, For } from 'solid-js'
import { DataTable, type DataTableSort } from '@hamur/ui-solid/data-table'
import { play } from '../play'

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

export default function DataTableExample() {
  const [sort, setSort] = createSignal<DataTableSort>(null)
  // The table holds the sort only; the app orders its rows.
  const rows = createMemo(() => {
    const current = sort()
    if (!current) {
      return members
    }
    const column = current.column as 'name' | 'role'
    const order = current.direction === 'ascending' ? 1 : -1
    return members.toSorted((a, b) => a[column].localeCompare(b[column]) * order)
  })
  return (
    <DataTable.Root
      class="data-table"
      sort={sort()}
      {...play('Root', { onSortChange: (next: DataTableSort) => setSort(next) })}
    >
      <DataTable.Caption class="data-table-caption" {...play('Caption')}>
        Members
        <span class="sr-only"> (column headers with buttons are sortable)</span>
      </DataTable.Caption>
      <DataTable.Header {...play('Header')}>
        <DataTable.Row {...play('Row')}>
          <DataTable.ColumnHeader column="name" class="data-table-head" {...play('ColumnHeader')}>
            <DataTable.SortTrigger class="data-table-sort" {...play('SortTrigger')}>
              Name
              <DataTable.SortIndicator
                class="data-table-sort-indicator"
                {...play('SortIndicator')}
              />
            </DataTable.SortTrigger>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader column="role" class="data-table-head" {...play('ColumnHeader')}>
            <DataTable.SortTrigger class="data-table-sort" {...play('SortTrigger')}>
              Role
              <DataTable.SortIndicator
                class="data-table-sort-indicator"
                {...play('SortIndicator')}
              />
            </DataTable.SortTrigger>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader class="data-table-head" {...play('ColumnHeader')}>
            Email
          </DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body {...play('Body')}>
        <For each={rows()}>
          {(member) => (
            <DataTable.Row value={member.value} class="data-table-row" {...play('Row')}>
              <DataTable.RowHeader class="data-table-cell" {...play('RowHeader')}>
                {member.name}
              </DataTable.RowHeader>
              <DataTable.Cell class="data-table-cell" {...play('Cell')}>
                {member.role}
              </DataTable.Cell>
              <DataTable.Cell class="data-table-cell" {...play('Cell')}>
                <a class="data-table-link" href={`mailto:${member.email}`}>
                  {member.email}
                </a>
              </DataTable.Cell>
            </DataTable.Row>
          )}
        </For>
      </DataTable.Body>
    </DataTable.Root>
  )
}
