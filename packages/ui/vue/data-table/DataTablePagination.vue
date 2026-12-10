<script setup lang="ts" generic="TData extends RowData">
import type { RowData, Table as TanStackTable } from '@tanstack/vue-table'
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import { Pagination } from '@hamur/ui-vue/pagination'
import {
  dataTablePaginationButtonClassName,
  dataTablePaginationButtonsClassName,
  dataTablePaginationClassName,
  dataTablePaginationControlsClassName,
  dataTablePaginationEdgeButtonClassName,
  dataTablePaginationPageClassName,
  dataTablePaginationPageSizeClassName,
  dataTablePaginationPageSizeLabelClassName,
  dataTablePaginationPageSizeTriggerClassName,
  dataTablePaginationSelectionClassName,
} from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select'
import type { DataTableFeatures } from '.'

// The selected-row count, the page size, the page number and the page buttons.
const props = defineProps<{
  table: TanStackTable<DataTableFeatures, TData>
  class?: HTMLAttributes['class']
}>()

const pageSizes = [10, 20, 25, 30, 40, 50]

// shadcn's names of the page buttons, on the headless controls' `aria-label`.
const labels = {
  first: 'Go to first page',
  previous: 'Go to previous page',
  next: 'Go to next page',
  last: 'Go to last page',
}

const page = h('div', { class: dataTablePaginationPageClassName })
const button = h(Button, {
  variant: 'outline',
  size: 'icon',
  class: dataTablePaginationButtonClassName,
})
const edgeButton = h(Button, {
  variant: 'outline',
  size: 'icon',
  class: dataTablePaginationEdgeButtonClassName,
})
</script>

<template>
  <div data-slot="data-table-pagination" :class="cn(dataTablePaginationClassName, props.class)">
    <div :class="dataTablePaginationSelectionClassName">
      {{ table.getFilteredSelectedRowModel().rows.length }} of
      {{ table.getFilteredRowModel().rows.length }} row(s) selected.
    </div>
    <Pagination.Root
      :value="table.atoms.pagination.get().pageIndex + 1"
      :total-pages="table.getPageCount()"
      :labels="labels"
      :class="dataTablePaginationControlsClassName"
      @value-change="(value: number) => table.setPageIndex(value - 1)"
    >
      <div :class="dataTablePaginationPageSizeClassName">
        <p :class="dataTablePaginationPageSizeLabelClassName">Rows per page</p>
        <Select
          :value="table.atoms.pagination.get().pageSize"
          @value-change="(value: unknown) => table.setPageSize(Number(value))"
        >
          <SelectTrigger
            size="sm"
            aria-label="Rows per page"
            :class="dataTablePaginationPageSizeTriggerClassName"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent side="top">
            <SelectItem v-for="size in pageSizes" :key="size" :value="size">{{ size }}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Pagination.Value :render="page" />
      <div :class="dataTablePaginationButtonsClassName">
        <Pagination.First :render="edgeButton">
          <span class="sr-only">Go to first page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m11 17-5-5 5-5" />
            <path d="m18 17-5-5 5-5" />
          </svg>
        </Pagination.First>
        <Pagination.Previous :render="button">
          <span class="sr-only">Go to previous page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m15 18-6-6 6-6" />
          </svg>
        </Pagination.Previous>
        <Pagination.Next :render="button">
          <span class="sr-only">Go to next page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </Pagination.Next>
        <Pagination.Last :render="edgeButton">
          <span class="sr-only">Go to last page</span>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="m6 17 5-5-5-5" />
            <path d="m13 17 5-5-5-5" />
          </svg>
        </Pagination.Last>
      </div>
    </Pagination.Root>
  </div>
</template>
