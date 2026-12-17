<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { tableHeadClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.ColumnHeader
    data-slot="data-table-column-header"
    :class="cn(tableHeadClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.ColumnHeader>
</template>
