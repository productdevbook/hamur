<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { SortableList as SortableListPrimitive } from '@hamur/ui-vue/sortable-list'
import {
  sortableListIconClassName,
  sortableListMoveButtonClassName,
  sortableListMoveHorizontalIconClassName,
  sortableListVerticalIconClassName,
} from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type SortableListMoveTarget = 'previous' | 'next' | 'first' | 'last'

const props = defineProps<{ class?: HTMLAttributes['class']; to: SortableListMoveTarget }>()

const moveIcons: Record<SortableListMoveTarget, { vertical: string[]; horizontal: string[] }> = {
  previous: { vertical: ['m18 15-6-6-6 6'], horizontal: ['m15 18-6-6 6-6'] },
  next: { vertical: ['m6 9 6 6 6-6'], horizontal: ['m9 18 6-6-6-6'] },
  first: {
    vertical: ['m17 11-5-5-5 5', 'm17 18-5-5-5 5'],
    horizontal: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  },
  last: {
    vertical: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'],
    horizontal: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  },
}
</script>

<template>
  <SortableListPrimitive.MoveButton
    :to="to"
    data-slot="sortable-list-move-button"
    :class="
      cn(
        buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
        sortableListMoveButtonClassName,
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
        <path v-for="d in moveIcons[to].vertical" :key="d" :d="d" />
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
        :class="cn(sortableListIconClassName, sortableListMoveHorizontalIconClassName)"
      >
        <path v-for="d in moveIcons[to].horizontal" :key="d" :d="d" />
      </svg>
    </slot>
  </SortableListPrimitive.MoveButton>
</template>
