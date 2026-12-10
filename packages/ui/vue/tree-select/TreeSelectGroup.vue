<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectGroupClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Group
    data-slot="tree-select-group"
    :class="cn(treeSelectGroupClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Group>
</template>
