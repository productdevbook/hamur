<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import {
  infiniteScrollLoadingClassName,
  infiniteScrollLoadingIconClassName,
} from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Loading
    data-slot="infinite-scroll-loading"
    :class="cn(infiniteScrollLoadingClassName, props.class)"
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
      :class="infiniteScrollLoadingIconClassName"
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
    <slot />
  </InfiniteScrollPrimitive.Loading>
</template>
