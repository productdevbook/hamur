<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { tableHeaderClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Header
    data-slot="data-table-header"
    :class="cn(tableHeaderClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.Header>
</template>
