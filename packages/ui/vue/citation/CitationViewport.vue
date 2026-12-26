<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationViewportClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Viewport
    data-slot="citation-viewport"
    :class="cn(citationViewportClassName, props.class)"
    ><slot
  /></CitationPrimitive.Viewport>
</template>
