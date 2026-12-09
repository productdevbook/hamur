<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SortableList as SortableListPrimitive } from '@hamur/ui-vue/sortable-list'
import {
  sortableListHandleClassName,
  sortableListHorizontalIconClassName,
  sortableListIconClassName,
  sortableListVerticalIconClassName,
} from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const verticalDots = [
  [9, 12],
  [9, 5],
  [9, 19],
  [15, 12],
  [15, 5],
  [15, 19],
]
const horizontalDots = [
  [12, 9],
  [19, 9],
  [5, 9],
  [12, 15],
  [19, 15],
  [5, 15],
]
</script>

<template>
  <SortableListPrimitive.Handle
    data-slot="sortable-list-handle"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListHandleClassName,
        props.class,
      )
    "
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
        :class="cn(sortableListIconClassName, sortableListVerticalIconClassName)"
      >
        <circle v-for="[cx, cy] in verticalDots" :key="`${cx}-${cy}`" :cx="cx" :cy="cy" r="1" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="cn(sortableListIconClassName, sortableListHorizontalIconClassName)"
      >
        <circle v-for="[cx, cy] in horizontalDots" :key="`${cx}-${cy}`" :cx="cx" :cy="cy" r="1" />
      </svg>
    </slot>
  </SortableListPrimitive.Handle>
</template>
