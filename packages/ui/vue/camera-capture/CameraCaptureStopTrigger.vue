<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureStopTriggerClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'outline', size: 'sm' },
)
</script>

<template>
  <CameraCapturePrimitive.StopTrigger
    data-slot="camera-capture-stop-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        cameraCaptureStopTriggerClassName,
        props.class,
      )
    "
    ><slot
  /></CameraCapturePrimitive.StopTrigger>
</template>
