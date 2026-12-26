<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { CameraCapture as CameraCapturePrimitive } from '@hamur/ui-vue/camera-capture'
import { cameraCaptureDeviceSelectClassName } from '../../styles/camera-capture.ts'
import { cn } from '../../styles/utils.ts'

const props = defineProps<{ class?: HTMLAttributes['class'] }>()
</script>

<template>
  <CameraCapturePrimitive.DeviceSelect
    data-slot="camera-capture-device-select"
    :class="cn(cameraCaptureDeviceSelectClassName, props.class)"
  />
</template>
