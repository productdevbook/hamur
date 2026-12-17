<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-vue/json-tree-view'
import { jsonTreeViewItemContentClassName } from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <JsonTreeViewPrimitive.ItemContent
    data-slot="json-tree-view-item-content"
    :class="cn(jsonTreeViewItemContentClassName, props.class)"
  >
    <slot />
  </JsonTreeViewPrimitive.ItemContent>
</template>
