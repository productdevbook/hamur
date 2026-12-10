import * as React from 'react'
import { DataTable } from '@hamur/ui-react/data-table'
import { Virtualizer } from '@hamur/ui-react/virtualizer'

const COLUMNS = 40
const columns = Array.from({ length: COLUMNS }, (_, index) => index)
const rows = Array.from({ length: 1000 }, (_, index) => index + 1)
const reading = (row: number, column: number) => ((row * 31 + column * 17) % 900) + 100

export default function VirtualizerDataTableExample() {
  const [range, setRange] = React.useState({ start: 0, end: 15 })
  return (
    <div className="stack">
      <div className="virtualizer-table-scroller" style={{ height: 288 }}>
        <DataTable.Root
          className="data-table virtualizer-table"
          aria-label="Sensor readings"
          grid
          rows={rows}
          style={{ width: COLUMNS * 96 }}
        >
          <DataTable.Header>
            <DataTable.Row>
              {columns.map((column) => (
                <DataTable.ColumnHeader
                  key={column}
                  columnIndex={column}
                  className="data-table-head virtualizer-table-head"
                >
                  {column === 0 ? 'Sensor' : `Hour ${column}`}
                </DataTable.ColumnHeader>
              ))}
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
              <DataTable.Row value={row} className="data-table-row">
                {columns.map((column) =>
                  column === 0 ? (
                    <DataTable.RowHeader
                      key={column}
                      columnIndex={column}
                      className="data-table-cell virtualizer-table-cell"
                    >
                      Sensor {row}
                    </DataTable.RowHeader>
                  ) : (
                    <DataTable.Cell
                      key={column}
                      columnIndex={column}
                      className="data-table-cell data-table-number virtualizer-table-cell"
                    >
                      {reading(row, column)}
                    </DataTable.Cell>
                  ),
                )}
              </DataTable.Row>
            )}
          </Virtualizer>
        </DataTable.Root>
      </div>
      <p className="muted">
        Rendered rows {range.start + 1} to {range.end} of 1,000
      </p>
    </div>
  )
}
