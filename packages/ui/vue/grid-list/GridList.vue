<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

// No shadcn item: one name per Base UI part (docs/design/log/grid-list.md, decision 40).
// `v-model:value` and every Base UI prop and event fall through.
const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.Root data-slot="grid-list" :class="cn(gridListClassName, props.class)">
    <slot />
  </GridListPrimitive.Root>
</template>
