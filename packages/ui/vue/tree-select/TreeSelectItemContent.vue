<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectItemContentClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.ItemContent
    data-slot="tree-select-item-content"
    :class="cn(treeSelectItemContentClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.ItemContent>
</template>
