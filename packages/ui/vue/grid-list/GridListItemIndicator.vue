<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { GridList as GridListPrimitive } from '@hamur/ui-vue/grid-list'
import {
  gridListItemIndicatorCheckClassName,
  gridListItemIndicatorClassName,
} from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <GridListPrimitive.ItemIndicator
    data-slot="grid-list-item-indicator"
    :class="cn(gridListItemIndicatorClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="gridListItemIndicatorCheckClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </slot>
  </GridListPrimitive.ItemIndicator>
</template>
