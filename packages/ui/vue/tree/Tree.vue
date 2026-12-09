<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Tree as TreePrimitive } from '@hamur/ui-vue/tree'
import { treeClassName } from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10). `v-model:value`,
// `v-model:expanded` and every Base UI prop fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreePrimitive.Root data-slot="tree" :class="cn(treeClassName, props.class)">
    <slot />
  </TreePrimitive.Root>
</template>
