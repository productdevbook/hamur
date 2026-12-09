<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { TreeSelect as TreeSelectPrimitive } from '@hamur/ui-vue/tree-select'
import { treeSelectInputClassName } from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreeSelectPrimitive.Input
    data-slot="tree-select-input"
    :class="cn(treeSelectInputClassName, props.class)"
  />
</template>
