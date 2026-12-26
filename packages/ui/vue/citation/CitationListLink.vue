<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationListLinkClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.ListLink
    data-slot="citation-list-link"
    :class="cn(citationListLinkClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CitationPrimitive.ListLink>
</template>
