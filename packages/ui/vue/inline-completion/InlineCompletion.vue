<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { InlineCompletion as InlineCompletionPrimitive } from '@hamur/ui-vue/inline-completion'
import { inlineCompletionClassName } from '../../styles/inline-completion.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <InlineCompletionPrimitive.Root
    data-slot="inline-completion"
    :class="cn(inlineCompletionClassName, props.class)"
    ><slot
  /></InlineCompletionPrimitive.Root>
</template>
