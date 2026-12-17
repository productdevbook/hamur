<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { PromptInput as PromptInputPrimitive } from '@hamur/ui-vue/prompt-input'
import { promptInputInputClassName } from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <PromptInputPrimitive.Input
    data-slot="prompt-input-input"
    :class="cn(promptInputInputClassName, props.class)"
  />
</template>
