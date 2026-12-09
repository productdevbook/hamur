import { createSignal, For } from 'solid-js'
import { DataTable } from '@hamur/ui-solid/data-table'
import { play } from '../play'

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
      <path class="data-table-check-mark" d="M3 8.5l3.5 3.5 6.5-8" />
      <path class="data-table-check-dash" d="M4 8h8" />
    </svg>
  )
}

export default function DataTableSelectionExample() {
  const [value, setValue] = createSignal<string[]>(['ada'])
  return (
    <div class="stack">
      <DataTable.Root
        class="data-table"
        aria-label="Recipients"
        selectable
        multiple
        value={value()}
        {...play('Root', { onValueChange: (next: string[]) => setValue(next) })}
      >
        <DataTable.Header>
          <DataTable.Row>
            <DataTable.ColumnHeader class="data-table-head data-table-check-column">
              <DataTable.SelectAllCheckbox
                class="data-table-checkbox"
                {...play('SelectAllCheckbox')}
              >
                <DataTable.CheckboxIndicator
                  class="data-table-check"
                  {...play('CheckboxIndicator')}
                >
                  <Check />
                </DataTable.CheckboxIndicator>
              </DataTable.SelectAllCheckbox>
            </DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head">Name</DataTable.ColumnHeader>
            <DataTable.ColumnHeader class="data-table-head">Email</DataTable.ColumnHeader>
          </DataTable.Row>
        </DataTable.Header>
        <DataTable.Body>
          <For each={people}>
            {(person) => (
              <DataTable.Row
                value={person.value}
                disabled={person.away}
                class="data-table-row"
                {...play('Row')}
              >
                <DataTable.Cell class="data-table-cell data-table-check-column">
                  <DataTable.RowCheckbox class="data-table-checkbox" {...play('RowCheckbox')}>
                    <DataTable.CheckboxIndicator class="data-table-check">
                      <Check />
                    </DataTable.CheckboxIndicator>
                  </DataTable.RowCheckbox>
                </DataTable.Cell>
                <DataTable.RowHeader class="data-table-cell" {...play('RowHeader')}>
                  {person.name}
                </DataTable.RowHeader>
                <DataTable.Cell class="data-table-cell">
                  {person.away ? 'Away until Monday' : person.email}
                </DataTable.Cell>
              </DataTable.Row>
            )}
          </For>
        </DataTable.Body>
      </DataTable.Root>
      <p class="muted">Selected: {value().join(', ') || 'none'}</p>
    </div>
  )
}
