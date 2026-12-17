<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-vue/json-tree-view'
import { jsonTreeViewClassName } from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <JsonTreeViewPrimitive.Root
    data-slot="json-tree-view"
    :class="cn(jsonTreeViewClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </JsonTreeViewPrimitive.Root>
</template>
