<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectTreeClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Tree
    data-slot="tree-select-tree"
    :class="cn(treeSelectTreeClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Tree>
</template>
