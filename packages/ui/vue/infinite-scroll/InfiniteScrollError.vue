<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import {
  infiniteScrollErrorClassName,
  infiniteScrollErrorIconClassName,
} from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Error
    data-slot="infinite-scroll-error"
    :class="cn(infiniteScrollErrorClassName, props.class)"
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
      :class="infiniteScrollErrorIconClassName"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </svg>
    <slot />
  </InfiniteScrollPrimitive.Error>
</template>
