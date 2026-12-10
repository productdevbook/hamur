<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import {
  paginationEllipsisClassName,
  paginationEllipsisLabelClassName,
} from '../../styles/pagination.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<!-- shadcn's `IconPlaceholder` (lucide `MoreHorizontalIcon`) as an inline SVG. -->
<template>
  <span
    aria-hidden="true"
    data-slot="pagination-ellipsis"
    :class="cn(paginationEllipsisClassName, props.class)"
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
    >
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
      <circle cx="5" cy="12" r="1" />
    </svg>
    <span :class="paginationEllipsisLabelClassName">More pages</span>
  </span>
</template>
