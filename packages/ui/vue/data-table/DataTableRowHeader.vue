<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { dataTableRowHeaderClassName } from '../../styles/data-table.ts'
import { tableCellClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.RowHeader
    data-slot="data-table-row-header"
    :class="cn(tableCellClassName, dataTableRowHeaderClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.RowHeader>
</template>
