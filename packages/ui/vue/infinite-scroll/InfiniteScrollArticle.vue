<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InfiniteScroll as InfiniteScrollPrimitive } from '@hamur/ui-vue/infinite-scroll'
import { infiniteScrollArticleClassName } from '../../styles/infinite-scroll.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InfiniteScrollPrimitive.Article
    data-slot="infinite-scroll-article"
    :class="cn(infiniteScrollArticleClassName, props.class)"
  >
    <slot />
  </InfiniteScrollPrimitive.Article>
</template>
