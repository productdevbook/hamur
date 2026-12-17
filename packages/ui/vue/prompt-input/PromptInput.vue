<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PromptInput as PromptInputPrimitive } from '@hamur/ui-vue/prompt-input'
import { promptInputClassName } from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PromptInputPrimitive.Root
    data-slot="prompt-input"
    :class="cn(promptInputClassName, props.class)"
  >
    <slot />
  </PromptInputPrimitive.Root>
</template>
