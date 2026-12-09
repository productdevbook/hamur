<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { checkboxClassName, checkboxIndicatorClassName } from '../../styles/checkbox.ts'
import {
  dataTableCheckboxCheckClassName,
  dataTableCheckboxClassName,
  dataTableCheckboxMinusClassName,
} from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'

// The header's checkbox: checked, mixed or not, over the rows of the page.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.SelectAllCheckbox
    data-slot="data-table-select-all-checkbox"
    :class="cn(checkboxClassName, dataTableCheckboxClassName, props.class)"
  >
    <DataTablePrimitive.CheckboxIndicator
      data-slot="data-table-checkbox-indicator"
      :class="checkboxIndicatorClassName"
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
        :class="dataTableCheckboxCheckClassName"
      >
        <path d="M20 6 9 17l-5-5" />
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
        :class="dataTableCheckboxMinusClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </DataTablePrimitive.CheckboxIndicator>
  </DataTablePrimitive.SelectAllCheckbox>
</template>
