<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed, h } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import {
  dataTableSortAscendingClassName,
  dataTableSortDescendingClassName,
  dataTableSortIndicatorClassName,
  dataTableSortTriggerClassName,
  dataTableSortUnsortedClassName,
} from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button'

// The button that sorts its column, with the arrow that shows the direction.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const trigger = computed(() =>
  h(Button, {
    variant: 'ghost',
    size: 'sm',
    class: cn(dataTableSortTriggerClassName, props.class),
  }),
)
</script>

<template>
  <DataTablePrimitive.SortTrigger data-slot="data-table-sort-trigger" :render="trigger">
    <slot />
    <DataTablePrimitive.SortIndicator
      data-slot="data-table-sort-indicator"
      :class="dataTableSortIndicatorClassName"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="dataTableSortUnsortedClassName"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="dataTableSortAscendingClassName"
      >
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="dataTableSortDescendingClassName"
      >
        <path d="M12 5v14" />
        <path d="m19 12-7 7-7-7" />
      </svg>
    </DataTablePrimitive.SortIndicator>
  </DataTablePrimitive.SortTrigger>
</template>
