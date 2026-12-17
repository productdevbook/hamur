<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollSentinelClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Sentinel
    data-slot="infinite-scroll-sentinel"
    :class="cn(infiniteScrollSentinelClassName, props.class)"
  >
    <slot />
  </InfiniteScrollPrimitive.Sentinel>
</template>
