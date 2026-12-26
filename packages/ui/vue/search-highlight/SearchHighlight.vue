<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchHighlightPrimitive.Root
    data-slot="search-highlight"
    :class="cn(searchHighlightClassName, props.class)"
  >
    <slot />
  </SearchHighlightPrimitive.Root>
</template>
