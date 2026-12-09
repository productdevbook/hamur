<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import { gridListItemClassName } from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

// `value` is declared because the Base UI part requires it; the rest falls through.
const props = defineProps<{ class?: HTMLAttributes['class']; value: unknown }>()
</script>

<template>
  <GridListPrimitive.Item
    data-slot="grid-list-item"
    :value="props.value"
    :class="cn(gridListItemClassName, props.class)"
  >
    <slot />
  </GridListPrimitive.Item>
</template>
