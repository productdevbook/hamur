<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CameraCapturePrimitive.Root
    data-slot="camera-capture"
    :class="cn(cameraCaptureClassName, props.class)"
    ><slot
  /></CameraCapturePrimitive.Root>
</template>
