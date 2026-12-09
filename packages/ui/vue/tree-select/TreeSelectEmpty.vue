<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectEmptyClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Empty
    data-slot="tree-select-empty"
    :class="cn(treeSelectEmptyClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Empty>
</template>
