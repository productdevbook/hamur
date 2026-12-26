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
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Cancel>
</template>
