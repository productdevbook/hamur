<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Root
    data-slot="infinite-scroll"
    :class="cn(infiniteScrollClassName, props.class)"
  >
    <slot />
  </InfiniteScrollPrimitive.Root>
</template>
