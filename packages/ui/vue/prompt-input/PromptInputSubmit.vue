<script setup lang="ts">
import type { VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'vue'
import { PromptInput as PromptInputPrimitive } from '@hamur/ui-vue/prompt-input'
import {
  promptInputSendIconClassName,
  promptInputStopIconClassName,
  promptInputSubmitClassName,
} from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  }>(),
  { variant: 'default', size: 'icon' },
)
</script>

<template>
  <PromptInputPrimitive.Submit
    data-slot="prompt-input-submit"
    :class="cn(buttonVariants({ variant, size }), promptInputSubmitClassName, props.class)"
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="promptInputSendIconClassName"
      >
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" /></svg
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        :class="promptInputStopIconClassName"
      >
        <rect width="14" height="14" x="5" y="5" rx="2" />
      </svg>
    </slot>
  </PromptInputPrimitive.Submit>
</template>
