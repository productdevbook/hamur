<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  paginationIconClassName,
  paginationLabelClassName,
  paginationNextClassName,
} from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'
import PaginationLink from './PaginationLink.vue'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; text?: string }>(), {
  text: 'Next',
})
</script>

<!-- shadcn's `IconPlaceholder` (lucide `ChevronRightIcon`) as an inline SVG. -->
<template>
  <PaginationLink
    aria-label="Go to next page"
    size="default"
    :class="cn(paginationNextClassName, props.class)"
  >
    <span :class="paginationLabelClassName">{{ text }}</span>
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="inline-end"
      :class="paginationIconClassName"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  </PaginationLink>
</template>
