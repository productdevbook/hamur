<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-vue/json-tree-view'
import { jsonTreeViewCountClassName } from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <JsonTreeViewPrimitive.Count
    data-slot="json-tree-view-count"
    :class="cn(jsonTreeViewCountClassName, props.class)"
  >
    <template v-if="$slots.default" #default="slotProps">
      <slot v-bind="slotProps" />
    </template>
  </JsonTreeViewPrimitive.Count>
</template>
