<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeGroupClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.Group data-slot="tree-group" :class="cn(treeGroupClassName, props.class)">
    <slot />
  </TreePrimitive.Group>
</template>
