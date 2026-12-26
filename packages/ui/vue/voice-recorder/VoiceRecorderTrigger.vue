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
    <template v-if="$slots.default" #default><slot /></template>
  </VoiceRecorderPrimitive.Trigger>
</template>
