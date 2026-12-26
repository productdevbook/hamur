<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-vue/inline-completion'
import { inlineCompletionInputClassName } from '../../styles/inline-completion.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InlineCompletionPrimitive.Input
    data-slot="inline-completion-input"
    :class="cn(inlineCompletionInputClassName, props.class)"
  />
</template>
