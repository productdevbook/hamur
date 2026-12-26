<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { VoiceRecorder as VoiceRecorderPrimitive } from '@hamur/ui-vue/voice-recorder'
import { voiceRecorderTriggerClassName } from '../../styles/voice-recorder.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'default', size: 'icon-sm' },
)
</script>

<template>
  <VoiceRecorderPrimitive.Trigger
    data-slot="voice-recorder-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        voiceRecorderTriggerClassName,
        props.class,
      )
    "
  >
    <slot>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        data-icon="record"
      >
        <path d="M12 5a7 7 0 1 0 0 14 7 7 0 1 0 0-14" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="currentColor"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        data-icon="stop"
      >
        <path d="M6 6h12v12H6z" />
      </svg>
    </slot>
  </VoiceRecorderPrimitive.Trigger>
</template>
