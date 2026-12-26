<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationPopupClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.Popup
    data-slot="citation-popup"
    :class="cn(citationPopupClassName, props.class)"
    ><slot
  /></CitationPrimitive.Popup>
</template>
