import { createSignal, For } from 'solid-js'
import { DataTable } from '@hamur/ui-solid/data-table'
import { Virtualizer } from '@hamur/ui-solid/virtualizer'

const COLUMNS = 40
const columns = Array.from({ length: COLUMNS }, (_, index) => index)
const rows = Array.from({ length: 1000 }, (_, index) => index + 1)
const reading = (row: number, column: number) => ((row * 31 + column * 17) % 900) + 100

export default function VirtualizerDataTableExample() {
  const [range, setRange] = createSignal({ start: 0, end: 15 })
  return (
    <div class="stack">
      <div class="virtualizer-table-scroller" style={{ height: '288px' }}>
        <DataTable.Root
          class="data-table virtualizer-table"
          aria-label="Sensor readings"
          grid
          rows={rows}
          style={{ width: `${COLUMNS * 96}px` }}
        >
          <DataTable.Header>
            <DataTable.Row>
              <For each={columns}>
                {(column) => (
                  <DataTable.ColumnHeader
                    columnIndex={column}
                    class="data-table-head virtualizer-table-head"
                  >
                    {column === 0 ? 'Sensor' : `Hour ${column}`}
                  </DataTable.ColumnHeader>
                )}
              </For>
            </DataTable.Row>
          </DataTable.Header>
          <Virtualizer
            layout="table"
            scrollElement={null}
            itemHeight={36}
            columnCount={COLUMNS}
            columnWidth={96}
            onRangeChange={setRange}
          >
            {(row: number) => (
              <DataTable.Row value={row} class="data-table-row">
                <For each={columns}>
                  {(column) =>
                    column === 0 ? (
                      <DataTable.RowHeader
                        columnIndex={column}
                        class="data-table-cell virtualizer-table-cell"
                      >
                        Sensor {row}
                      </DataTable.RowHeader>
                    ) : (
                      <DataTable.Cell
                        columnIndex={column}
                        class="data-table-cell data-table-number virtualizer-table-cell"
                      >
                        {reading(row, column)}
                      </DataTable.Cell>
                    )
                  }
                </For>
              </DataTable.Row>
            )}
          </Virtualizer>
        </DataTable.Root>
      </div>
      <p class="muted">
        Rendered rows {range().start + 1} to {range().end} of 1,000
      </p>
    </div>
  )
}
