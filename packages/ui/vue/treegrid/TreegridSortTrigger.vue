<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Treegrid as TreegridPrimitive } from '@hamur/ui-vue/treegrid'
import { buttonVariants } from '../button'
import { treegridSortTriggerClassName } from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'
import TreegridSortIndicator from './TreegridSortIndicator.vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <TreegridPrimitive.SortTrigger
    data-slot="treegrid-sort-trigger"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'sm' }),
        treegridSortTriggerClassName,
        props.class,
      )
    "
  >
    <slot />
    <TreegridSortIndicator />
  </TreegridPrimitive.SortTrigger>
</template>
