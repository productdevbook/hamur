<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectStatusClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Status
    data-slot="tree-select-status"
    :class="cn(treeSelectStatusClassName, props.class)"
  >
    <slot />
  </TreeSelectPrimitive.Status>
</template>
