<script setup lang="ts">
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
  dataTablePaginationPageSizeSelectClassName,
  dataTablePaginationSelectionClassName,
} from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

// The page buttons, the page number and, with `pageSizeOptions`, the page size, on the headless
// Pagination: its props and events (`value`, `item-count`, `@value-change`, …) are the Root's.
// The `selection` slot is the text before the controls, such as "2 of 12 row(s) selected."
const props = defineProps<{
  class?: HTMLAttributes['class']
  labels?: Partial<Record<string, string>>
  pageSizeOptions?: readonly number[]
}>()

// shadcn's names of the page buttons, on the headless controls' `aria-label`.
const defaultLabels = {
  first: 'Go to first page',
  previous: 'Go to previous page',
  next: 'Go to next page',
  last: 'Go to last page',
}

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
  <Pagination.Root
    data-slot="data-table-pagination"
    :class="cn(dataTablePaginationClassName, props.class)"
    :labels="{ ...defaultLabels, ...labels }"
  >
    <div :class="dataTablePaginationSelectionClassName"><slot name="selection" /></div>
    <div :class="dataTablePaginationControlsClassName">
      <label v-if="pageSizeOptions" :class="dataTablePaginationPageSizeClassName">
        <span :class="dataTablePaginationPageSizeLabelClassName">Rows per page</span>
        <Pagination.PageSize
          :options="pageSizeOptions"
          :class="dataTablePaginationPageSizeSelectClassName"
        />
      </label>
      <Pagination.Value :class="dataTablePaginationPageClassName" />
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
    </div>
  </Pagination.Root>
</template>
