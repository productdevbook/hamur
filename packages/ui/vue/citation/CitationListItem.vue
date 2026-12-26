<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationListItemClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ source: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.ListItem
    :source="props.source"
    data-slot="citation-list-item"
    :class="cn(citationListItemClassName, props.class)"
    ><slot
  /></CitationPrimitive.ListItem>
</template>
