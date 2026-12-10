import * as React from 'react'
import { DataTable } from '@hamur/ui-react/data-table'
import { play } from './_play'

const people = [
  { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
  { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
  { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
  { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
  { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
]

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
      <path className="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
      <path className="data-table-check-dash" d="M4 8h8" />
    </svg>
  )
}

export default function DataTableSelectionExample() {
  const [value, setValue] = React.useState<string[]>(['ada'])
  return (
    <div className="stack">
      <DataTable.Root
        className="data-table"
        aria-label="Recipients"
        selectable
        multiple
        value={value}
        {...play('Root', { onValueChange: setValue })}
      >
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader className="data-table-head data-table-check-column">
              <DataTable.SelectAllCheckbox
                className="data-table-checkbox"
                {...play('SelectAllCheckbox')}
              >
                <DataTable.CheckboxIndicator
                  className="data-table-check"
                  {...play('CheckboxIndicator')}
                >
                  <Check />
                </DataTable.CheckboxIndicator>
              </DataTable.SelectAllCheckbox>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Name</DataTable.ColumnHeader>
            <DataTable.ColumnHeader className="data-table-head">Email</DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          {people.map((person) => (
            <DataTable.Row
              key={person.value}
              value={person.value}
              disabled={person.away}
              className="data-table-row"
              {...play('Row')}
            >
              <DataTable.Cell className="data-table-cell data-table-check-column">
                <DataTable.RowCheckbox className="data-table-checkbox" {...play('RowCheckbox')}>
                  <DataTable.CheckboxIndicator className="data-table-check">
                    <Check />
                  </DataTable.CheckboxIndicator>
                </DataTable.RowCheckbox>
              </DataTable.Cell>
              <DataTable.RowHeader className="data-table-cell" {...play('RowHeader')}>
                {person.name}
              </DataTable.RowHeader>
              <DataTable.Cell className="data-table-cell">
                {person.away ? 'Away until Monday' : person.email}
              </DataTable.Cell>
            </DataTable.Row>
          ))}
        </DataTable.Body>
      </DataTable.Root>
      <p className="muted">Selected: {value.join(', ') || 'none'}</p>
    </div>
  )
}
