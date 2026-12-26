<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import type { VariantProps } from 'class-variance-authority'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureConfirmTriggerClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button'

type ButtonVariants = VariantProps<typeof buttonVariants>

const props = withDefaults(
  defineProps<{
    class?: HTMLAttributes['class']
    variant?: ButtonVariants['variant']
    size?: ButtonVariants['size']
  }>(),
  { variant: 'default', size: 'sm' },
)
</script>

<template>
  <CameraCapturePrimitive.ConfirmTrigger
    data-slot="camera-capture-confirm-trigger"
    :class="
      cn(
        buttonVariants({ variant: props.variant, size: props.size }),
        cameraCaptureConfirmTriggerClassName,
        props.class,
      )
    "
    ><slot
  /></CameraCapturePrimitive.ConfirmTrigger>
</template>
