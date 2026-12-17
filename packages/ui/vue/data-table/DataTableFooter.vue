<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { tableFooterClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <DataTablePrimitive.Footer
    data-slot="data-table-footer"
    :class="cn(tableFooterClassName, props.class)"
  >
    <slot />
  </DataTablePrimitive.Footer>
</template>
