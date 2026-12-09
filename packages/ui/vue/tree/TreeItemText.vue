<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeItemTextClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.ItemText
    data-slot="tree-item-text"
    :class="cn(treeItemTextClassName, props.class)"
  >
    <slot />
  </TreePrimitive.ItemText>
</template>
