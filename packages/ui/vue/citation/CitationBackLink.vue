<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationBackLinkClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.BackLink
    data-slot="citation-back-link"
    :class="cn(citationBackLinkClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CitationPrimitive.BackLink>
</template>
