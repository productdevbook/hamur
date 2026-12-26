<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationPageClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ source: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Page
    :source="props.source"
    data-slot="citation-page"
    :class="cn(citationPageClassName, props.class)"
    ><slot
  /></CitationPrimitive.Page>
</template>
