<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeItemContentClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.ItemContent
    data-slot="tree-item-content"
    :class="cn(treeItemContentClassName, props.class)"
  >
    <slot />
  </TreePrimitive.ItemContent>
</template>
