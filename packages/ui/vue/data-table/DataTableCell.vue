<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { tableCellClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Cell data-slot="data-table-cell" :class="cn(tableCellClassName, props.class)">
    <slot />
  </DataTablePrimitive.Cell>
</template>
