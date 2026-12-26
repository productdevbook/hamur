<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightCountClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <SearchHighlightPrimitive.Count
    data-slot="search-highlight-count"
    :class="cn(searchHighlightCountClassName, props.class)"
  />
</template>
