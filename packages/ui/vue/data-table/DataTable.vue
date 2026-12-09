<script setup lang="ts" generic="TData extends RowData">
import type { RowData, SortingState, Table as TanStackTable } from '@tanstack/vue-table'
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { FlexRender } from '@tanstack/vue-table'
import { DataTable as DataTablePrimitive, type DataTableSort } from '@hamur/ui-vue/data-table'
import {
  dataTableClassName,
  dataTableEmptyClassName,
  dataTableRowHeaderClassName,
} from '../../styles/data-table.ts'
import {
  tableBodyClassName,
  tableCellClassName,
  tableClassName,
  tableContainerClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'
import type { DataTableFeatures } from '.'

// The table of a `useDataTable` instance on hamur's Data Table parts in table mode: its
// header groups, the current page's rows, or "No results.". TanStack's sorting is the table's
// `sort` and its row selection the table's value; `rowHeader` is the id of the column whose cells
// name their rows, the first data column by default. Other attributes (`aria-label`) go to the
// table.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  table: TanStackTable<DataTableFeatures, TData>
  rowHeader?: string
  class?: HTMLAttributes['class']
}>()

const multiple = computed(() => props.table.options.enableMultiRowSelection !== false)

const sort = computed<DataTableSort>(() => {
  const first = props.table.atoms.sorting.get()[0]
  return first ? { column: first.id, direction: first.desc ? 'descending' : 'ascending' } : null
})

const value = computed(() => {
  const selection = props.table.atoms.rowSelection.get()
  const selected = Object.keys(selection).filter((id) => selection[id])
  return multiple.value ? selected : (selected[0] ?? null)
})

const headerColumn = computed(
  () =>
    props.rowHeader ??
    props.table.getVisibleLeafColumns().find((column) => column.accessorFn !== undefined)?.id,
)

function onSortChange(next: DataTableSort) {
  const sorting: SortingState = next
    ? [{ id: next.column, desc: next.direction === 'descending' }]
    : []
  props.table.setSorting(sorting)
}

function onValueChange(next: string[] | string | null) {
  const ids = Array.isArray(next) ? next : next == null ? [] : [next]
  props.table.setRowSelection(Object.fromEntries(ids.map((id) => [id, true as const])))
}

const rowHeaderClassName = cn(tableCellClassName, dataTableRowHeaderClassName)
const emptyClassName = cn(tableCellClassName, dataTableEmptyClassName)
</script>

<template>
  <div data-slot="data-table" :class="cn(dataTableClassName, props.class)">
    <div data-slot="table-container" :class="tableContainerClassName">
      <DataTablePrimitive.Root
        data-slot="table"
        :class="tableClassName"
        :sort="sort"
        :selectable="table.options.enableRowSelection !== false"
        :multiple="multiple"
        :value="value"
        v-bind="$attrs"
        @sort-change="onSortChange"
        @value-change="onValueChange"
      >
        <DataTablePrimitive.Header data-slot="table-header" :class="tableHeaderClassName">
          <DataTablePrimitive.Row
            v-for="headerGroup in table.getHeaderGroups()"
            :key="headerGroup.id"
            data-slot="table-row"
            :class="tableRowClassName"
          >
            <DataTablePrimitive.ColumnHeader
              v-for="header in headerGroup.headers"
              :key="header.id"
              :column="header.column.id"
              :colspan="header.colSpan"
              data-slot="table-head"
              :class="tableHeadClassName"
            >
              <FlexRender v-if="!header.isPlaceholder" :header="header" />
            </DataTablePrimitive.ColumnHeader>
          </DataTablePrimitive.Row>
        </DataTablePrimitive.Header>
        <DataTablePrimitive.Body data-slot="table-body" :class="tableBodyClassName">
          <DataTablePrimitive.Row
            v-for="row in table.getRowModel().rows"
            :key="row.id"
            :value="row.id"
            :selectable="row.getCanSelect()"
            data-slot="table-row"
            :data-state="row.getIsSelected() ? 'selected' : undefined"
            :class="tableRowClassName"
          >
            <template v-for="cell in row.getVisibleCells()" :key="cell.id">
              <DataTablePrimitive.RowHeader
                v-if="cell.column.id === headerColumn"
                data-slot="table-cell"
                :class="rowHeaderClassName"
              >
                <FlexRender :cell="cell" />
              </DataTablePrimitive.RowHeader>
              <DataTablePrimitive.Cell v-else data-slot="table-cell" :class="tableCellClassName">
                <FlexRender :cell="cell" />
              </DataTablePrimitive.Cell>
            </template>
          </DataTablePrimitive.Row>
          <DataTablePrimitive.Empty data-slot="table-row" :class="tableRowClassName">
            <DataTablePrimitive.Cell
              :colspan="table.getVisibleLeafColumns().length"
              data-slot="table-cell"
              :class="emptyClassName"
              >No results.</DataTablePrimitive.Cell
            >
          </DataTablePrimitive.Empty>
        </DataTablePrimitive.Body>
      </DataTablePrimitive.Root>
    </div>
  </div>
</template>
