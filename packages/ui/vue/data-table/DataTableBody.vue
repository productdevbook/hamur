<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { tableBodyClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Body data-slot="data-table-body" :class="cn(tableBodyClassName, props.class)">
    <slot />
  </DataTablePrimitive.Body>
</template>
