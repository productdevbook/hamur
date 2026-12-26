<script setup lang="ts">
import { SearchHighlight as SearchHighlightPrimitive } from '@hamur/ui-vue/search-highlight'
import { searchHighlightCountClassName } from '../../styles/search-highlight.ts'
import { cn } from '../../styles/utils.ts'
import { h, useSlots } from 'vue'
import type { HTMLAttributes } from 'vue'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()

const slots = useSlots()
const element = () =>
  h(
    SearchHighlightPrimitive.Count,
    {
      'data-slot': 'search-highlight-count',
      class: cn(searchHighlightCountClassName, props.class),
    },
    slots.default ? slots : undefined,
  )
</script>

<template>
  <component :is="element()" />
</template>
