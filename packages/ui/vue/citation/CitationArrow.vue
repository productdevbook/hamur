<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationArrowClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Arrow
    data-slot="citation-arrow"
    :class="cn(citationArrowClassName, props.class)"
    ><slot
  /></CitationPrimitive.Arrow>
</template>
