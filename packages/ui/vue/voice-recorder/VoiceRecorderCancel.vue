<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderCancelClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'ghost', size: 'icon-sm' },
)
</script>

<template>
  <VoiceRecorderPrimitive.Cancel
    data-slot="voice-recorder-cancel"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        voiceRecorderCancelClassName,
        props.class,
      )
    "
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
        data-icon="cancel"
      >
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </slot>
  </VoiceRecorderPrimitive.Cancel>
</template>
