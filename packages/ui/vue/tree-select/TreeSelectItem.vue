<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectItemClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Item
    data-slot="tree-select-item"
    :class="cn(treeSelectItemClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Item>
</template>
