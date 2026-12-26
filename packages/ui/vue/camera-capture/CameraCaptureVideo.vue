<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureVideoClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CameraCapturePrimitive.Video
    data-slot="camera-capture-video"
    :class="cn(cameraCaptureVideoClassName, props.class)"
  />
</template>
