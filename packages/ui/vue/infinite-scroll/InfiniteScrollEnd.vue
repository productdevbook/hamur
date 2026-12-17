<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollEndClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.End
    data-slot="infinite-scroll-end"
    :class="cn(infiniteScrollEndClassName, props.class)"
  >
    <slot />
  </InfiniteScrollPrimitive.End>
</template>
