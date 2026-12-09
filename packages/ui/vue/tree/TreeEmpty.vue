<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeEmptyClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.Empty data-slot="tree-empty" :class="cn(treeEmptyClassName, props.class)">
    <slot />
  </TreePrimitive.Empty>
</template>
