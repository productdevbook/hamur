<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectPositionerClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; sideOffset?: number }>(),
  {
    sideOffset: 4,
  },
)
</script>

<template>
  <TreeSelectPrimitive.Positioner
    data-slot="tree-select-positioner"
    :side-offset="sideOffset"
    :class="cn(treeSelectPositionerClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Positioner>
</template>
