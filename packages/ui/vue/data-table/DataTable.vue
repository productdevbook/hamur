<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { DataTable as DataTablePrimitive } from '@hamur/ui-vue/data-table'
import { dataTableClassName } from '../../styles/data-table.ts'
import { tableClassName } from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

// The attributes and events (`sort`, `value`, `selectable`, `aria-label`, `@sort-change`, …) go to the
// headless Root; the container takes none.
defineOptions({ inheritAttrs: false })

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <div data-slot="data-table-container" :class="dataTableClassName">
    <DataTablePrimitive.Root
      data-slot="data-table"
      v-bind="$attrs"
      :class="cn(tableClassName, props.class)"
    >
      <slot />
    </DataTablePrimitive.Root>
  </div>
</template>
