<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-vue/inline-completion'
import { inlineCompletionGhostClassName } from '../../styles/inline-completion.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InlineCompletionPrimitive.Ghost
    data-slot="inline-completion-ghost"
    :class="cn(inlineCompletionGhostClassName, props.class)"
  />
</template>
