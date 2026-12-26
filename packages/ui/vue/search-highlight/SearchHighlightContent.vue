<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightContentClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchHighlightPrimitive.Content
    data-slot="search-highlight-content"
    :class="cn(searchHighlightContentClassName, props.class)"
  >
    <slot />
  </SearchHighlightPrimitive.Content>
</template>
