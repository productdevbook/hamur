<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectItemTextClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.ItemText
    data-slot="tree-select-item-text"
    :class="cn(treeSelectItemTextClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.ItemText>
</template>
