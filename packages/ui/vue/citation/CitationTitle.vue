<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationTitleClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Title
    data-slot="citation-title"
    :class="cn(citationTitleClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CitationPrimitive.Title>
</template>
