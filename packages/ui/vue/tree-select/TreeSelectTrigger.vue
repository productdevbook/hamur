<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectTriggerClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'
import TreeSelectIcon from './TreeSelectIcon.vue'

const props = withDefaults(
  defineProps<{ class?: HTMLAttributes['class']; size?: 'sm' | 'default' }>(),
  { size: 'default' },
)
</script>

<template>
  <TreeSelectPrimitive.Trigger
    data-slot="tree-select-trigger"
    :data-size="size"
    :class="cn(treeSelectTriggerClassName, props.class)"
  >
    <slot />
    <TreeSelectIcon />
  </TreeSelectPrimitive.Trigger>
</template>
