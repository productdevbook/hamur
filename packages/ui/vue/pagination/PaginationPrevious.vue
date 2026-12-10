<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  paginationIconClassName,
  paginationLabelClassName,
  paginationPreviousClassName,
} from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'
import PaginationLink from './PaginationLink.vue'

const props = withDefaults(defineProps<{ class?: HTMLAttributes['class']; text?: string }>(), {
  text: 'Previous',
})
</script>

<!-- shadcn's `IconPlaceholder` (lucide `ChevronLeftIcon`) as an inline SVG. -->
<template>
  <PaginationLink
    aria-label="Go to previous page"
    size="default"
    :class="cn(paginationPreviousClassName, props.class)"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      data-icon="inline-start"
      :class="paginationIconClassName"
    >
      <path d="m15 18-6-6 6-6" />
    </svg>
    <span :class="paginationLabelClassName">{{ text }}</span>
  </PaginationLink>
</template>
