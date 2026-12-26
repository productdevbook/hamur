<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCapturePreviewClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CameraCapturePrimitive.Preview
    data-slot="camera-capture-preview"
    :class="cn(cameraCapturePreviewClassName, props.class)"
  />
</template>
