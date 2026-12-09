<script lang="ts">
  import { DataTable } from '@hamur/ui-svelte/data-table'
  import { Virtualizer } from '@hamur/ui-svelte/virtualizer'

  const COLUMNS = 40
  const columns = Array.from({ length: COLUMNS }, (_, index) => index)
  const rows = Array.from({ length: 1000 }, (_, index) => index + 1)
  const reading = (row: number, column: number) => ((row * 31 + column * 17) % 900) + 100
  let range = $state({ start: 0, end: 15 })
</script>

<div class="stack">
  <div class="virtualizer-table-scroller" style="height: 288px">
    <DataTable.Root
      class="data-table virtualizer-table"
      aria-label="Sensor readings"
      grid
      {rows}
      style="width: {COLUMNS * 96}px"
    >
      <DataTable.Header>
        <DataTable.Row>
          {#each columns as column (column)}
            <DataTable.ColumnHeader columnIndex={column} class="data-table-head virtualizer-table-head">
              {column === 0 ? 'Sensor' : `Hour ${column}`}
            </DataTable.ColumnHeader>
          {/each}
        </DataTable.Row>
      </DataTable.Header>
      <Virtualizer
        layout="table"
        scrollElement={null}
        itemHeight={36}
        columnCount={COLUMNS}
        columnWidth={96}
        onRangeChange={(next: { start: number; end: number }) => (range = next)}
      >
        {#snippet children(row: number)}
          <DataTable.Row value={row} class="data-table-row">
            {#each columns as column (column)}
              {#if column === 0}
                <DataTable.RowHeader columnIndex={column} class="data-table-cell virtualizer-table-cell">
                  Sensor {row}
                </DataTable.RowHeader>
              {:else}
                <DataTable.Cell
                  columnIndex={column}
                  class="data-table-cell data-table-number virtualizer-table-cell"
                >
                  {reading(row, column)}
                </DataTable.Cell>
              {/if}
            {/each}
          </DataTable.Row>
        {/snippet}
      </Virtualizer>
    </DataTable.Root>
  </div>
  <p class="muted">Rendered rows {range.start + 1} to {range.end} of 1,000</p>
</div>
