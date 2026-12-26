<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { Citation as CitationPrimitive } from '@hamur/ui-vue/citation'
import { citationNoteRefClassName } from '../../styles/citation.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ source: string; class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CitationPrimitive.NoteRef
    :source="props.source"
    data-slot="citation-note-ref"
    :class="cn(citationNoteRefClassName, props.class)"
  >
    <template v-if="$slots.default" #default><slot /></template>
  </CitationPrimitive.NoteRef>
</template>
