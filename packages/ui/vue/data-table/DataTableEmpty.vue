<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { dataTableEmptyClassName } from '../../styles/data-table.ts'
import { tableCellClassName, tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

// The row shown while the body has no rows; `colspan` is the number of columns.
const props = defineProps<{ class?: HTMLAttributes['class']; colspan?: number }>()
</script>

<template>
  <DataTablePrimitive.Empty
    data-slot="data-table-empty"
    :class="cn(tableRowClassName, props.class)"
  >
    <DataTablePrimitive.Cell
      :colspan="colspan"
      data-slot="data-table-cell"
      :class="cn(tableCellClassName, dataTableEmptyClassName)"
    >
      <slot />
    </DataTablePrimitive.Cell>
  </DataTablePrimitive.Empty>
</template>
