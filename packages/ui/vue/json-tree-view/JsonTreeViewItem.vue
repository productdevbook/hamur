<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { JsonTreeView as JsonTreeViewPrimitive } from '@hamur/ui-vue/json-tree-view'
import { jsonTreeViewItemClassName } from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <JsonTreeViewPrimitive.Item
    data-slot="json-tree-view-item"
    :class="cn(jsonTreeViewItemClassName, props.class)"
  >
    <slot />
  </JsonTreeViewPrimitive.Item>
</template>
