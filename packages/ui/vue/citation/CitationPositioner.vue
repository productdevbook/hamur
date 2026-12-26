<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationPositionerClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Positioner
    data-slot="citation-positioner"
    :class="cn(citationPositionerClassName, props.class)"
    ><slot
  /></CitationPrimitive.Positioner>
</template>
