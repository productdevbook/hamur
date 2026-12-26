<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationPortalClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Portal
    data-slot="citation-portal"
    :class="cn(citationPortalClassName, props.class)"
    ><slot
  /></CitationPrimitive.Portal>
</template>
