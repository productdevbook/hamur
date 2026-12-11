import * as React from 'react'
import { DataTable, type DataTableSort } from '@hamur/ui-react/data-table'
import { play } from './_play'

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

// The table holds the sort only; the app orders its rows.
function sorted(rows: Member[], sort: DataTableSort) {
  if (!sort) {
    return rows
  }
  const column = sort.column as 'name' | 'role'
  const order = sort.direction === 'ascending' ? 1 : -1
  return rows.toSorted((a, b) => a[column].localeCompare(b[column]) * order)
}

export default function DataTableExample() {
  const [sort, setSort] = React.useState<DataTableSort>(null)
  return (
    <DataTable.Root className="data-table" sort={sort} {...play('Root', { onSortChange: setSort })}>
      <DataTable.Caption className="data-table-caption" {...play('Caption')}>
        Members
        <span className="sr-only"> (column headers with buttons are sortable)</span>
      </DataTable.Caption>
      <DataTable.Header {...play('Header')}>
        <DataTable.Row {...play('Row')}>
          <DataTable.ColumnHeader
            column="name"
            className="data-table-head"
            {...play('ColumnHeader')}
          >
            <DataTable.SortTrigger className="data-table-sort" {...play('SortTrigger')}>
              Name
              <DataTable.SortIndicator
                className="data-table-sort-indicator"
                {...play('SortIndicator')}
              />
            </DataTable.SortTrigger>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader
            column="role"
            className="data-table-head"
            {...play('ColumnHeader')}
          >
            <DataTable.SortTrigger className="data-table-sort" {...play('SortTrigger')}>
              Role
              <DataTable.SortIndicator
                className="data-table-sort-indicator"
                {...play('SortIndicator')}
              />
            </DataTable.SortTrigger>
          </DataTable.ColumnHeader>
          <DataTable.ColumnHeader className="data-table-head" {...play('ColumnHeader')}>
            Email
          </DataTable.ColumnHeader>
        </DataTable.Row>
      </DataTable.Header>
      <DataTable.Body {...play('Body')}>
        {sorted(members, sort).map((member) => (
          <DataTable.Row
            key={member.value}
            value={member.value}
            className="data-table-row"
            {...play('Row')}
          >
            <DataTable.RowHeader className="data-table-cell" {...play('RowHeader')}>
              {member.name}
            </DataTable.RowHeader>
            <DataTable.Cell className="data-table-cell" {...play('Cell')}>
              {member.role}
            </DataTable.Cell>
            <DataTable.Cell className="data-table-cell" {...play('Cell')}>
              <a className="data-table-link" href={`mailto:${member.email}`}>
                {member.email}
              </a>
            </DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable.Body>
    </DataTable.Root>
  )
}
