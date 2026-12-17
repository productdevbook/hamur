<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { dataTableCaptionClassName } from '../../styles/data-table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Caption
    data-slot="data-table-caption"
    :class="cn(dataTableCaptionClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.Caption>
</template>
