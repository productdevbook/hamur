<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeItemClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.Item data-slot="tree-item" :class="cn(treeItemClassName, props.class)">
    <slot />
  </TreePrimitive.Item>
</template>
