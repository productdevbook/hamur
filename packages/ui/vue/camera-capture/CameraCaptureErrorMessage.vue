<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureErrorMessageClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CameraCapturePrimitive.ErrorMessage
    data-slot="camera-capture-error-message"
    :class="cn(cameraCaptureErrorMessageClassName, props.class)"
  />
</template>
