<script setup lang="ts">
import type { CellData, Column, RowData } from '@tanstack/vue-table'
import type { HTMLAttributes } from 'vue'
import { h } from 'vue'
import {
  dataTableColumnHeaderClassName,
  dataTableColumnHeaderTriggerClassName,
} from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../dropdown-menu'
import type { DataTableFeatures } from '.'

// A column's header: its title, or a menu that sorts the column or hides it when it can.
const props = defineProps<{
  /**
   * The column, of any row and value type: the column definitions render the header with `h()`,
   * which infers no SFC generic, and TanStack's `Column` is invariant in both, so the prop takes
   * the five methods the header calls.
   */
  column: Pick<
    Column<DataTableFeatures, RowData, CellData>,
    'getCanSort' | 'getIsSorted' | 'toggleSorting' | 'getCanHide' | 'toggleVisibility'
  >
  title: string
  class?: HTMLAttributes['class']
}>()

const trigger = h(Button, {
  variant: 'ghost',
  size: 'sm',
  class: dataTableColumnHeaderTriggerClassName,
})
</script>

<template>
  <div v-if="!column.getCanSort()" data-slot="data-table-column-header" :class="cn(props.class)">
    {{ title }}
  </div>
  <div
    v-else
    data-slot="data-table-column-header"
    :class="cn(dataTableColumnHeaderClassName, props.class)"
  >
    <DropdownMenu>
      <DropdownMenuTrigger :render="trigger">
        <span>{{ title }}</span>
        <svg
          v-if="column.getIsSorted() === 'desc'"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </svg>
        <svg
          v-else-if="column.getIsSorted() === 'asc'"
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12 7-7 7 7" />
          <path d="M12 19V5" />
        </svg>
        <svg
          v-else
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m7 15 5 5 5-5" />
          <path d="m7 9 5-5 5 5" />
        </svg>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem @click="column.toggleSorting(false)">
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
            <path d="m5 12 7-7 7 7" />
            <path d="M12 19V5" />
          </svg>
          Asc
        </DropdownMenuItem>
        <DropdownMenuItem @click="column.toggleSorting(true)">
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
            <path d="M12 5v14" />
            <path d="m19 12-7 7-7-7" />
          </svg>
          Desc
        </DropdownMenuItem>
        <template v-if="column.getCanHide()">
          <DropdownMenuSeparator />
          <DropdownMenuItem @click="column.toggleVisibility(false)">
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
              <path
                d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
              />
              <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
              <path
                d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
              />
              <path d="m2 2 20 20" />
            </svg>
            Hide
          </DropdownMenuItem>
        </template>
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
</template>
