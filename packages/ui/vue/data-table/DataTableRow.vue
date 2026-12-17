<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { dataTableRowClassName } from '../../styles/data-table.ts'
import { tableRowClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Row
    data-slot="data-table-row"
    :class="cn(tableRowClassName, dataTableRowClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.Row>
</template>
