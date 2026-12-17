<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollFeedClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Feed
    data-slot="infinite-scroll-feed"
    :class="cn(infiniteScrollFeedClassName, props.class)"
  >
    <slot />
  </InfiniteScrollPrimitive.Feed>
</template>
