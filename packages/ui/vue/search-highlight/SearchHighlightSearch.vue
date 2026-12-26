<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightSearchClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchHighlightPrimitive.Search
    data-slot="search-highlight-search"
    :class="cn(searchHighlightSearchClassName, props.class)"
  >
    <slot />
  </SearchHighlightPrimitive.Search>
</template>
