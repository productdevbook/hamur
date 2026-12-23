<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import type { CameraCaptureCode } from '@hamur/ui-core'
import { CameraCapture } from '@hamur/ui-vue/camera-capture'

interface Detector {
  detect(source: HTMLVideoElement): Promise<CameraCaptureCode[]>
}

const detector = shallowRef<Detector>()
const missing = ref(false)
const codes = ref<string[]>([])
onMounted(() => {
  const Native = (window as { BarcodeDetector?: new () => Detector }).BarcodeDetector
  if (Native) detector.value = new Native()
  else missing.value = true
})
const found = (next: CameraCaptureCode[]) => codes.value.push(...next.map((each) => each.rawValue))
const type = (event: Event) => {
  const field = event.target as HTMLInputElement
  if (!field.value) return
  codes.value.push(field.value)
  field.value = ''
}
</script>

<template>
  <div class="camera-capture-demo">
    <CameraCapture.Root
      class="camera-capture"
      facing-mode="environment"
      :detector="detector"
      :on-detect="found"
    >
      <div class="camera-capture-frame">
        <CameraCapture.Video class="camera-capture-media" />
        <CameraCapture.ErrorMessage class="camera-capture-error" />
      </div>
      <div class="camera-capture-controls">
        <CameraCapture.StartTrigger class="button">Start scanning</CameraCapture.StartTrigger>
        <CameraCapture.StopTrigger class="button">Stop camera</CameraCapture.StopTrigger>
        <CameraCapture.DeviceSelect class="camera-capture-select" />
      </div>
    </CameraCapture.Root>
    <p v-if="missing" class="camera-capture-hint">
      This browser has no BarcodeDetector. Pass a polyfill with the same detect method.
    </p>
    <input
      class="camera-capture-code-field"
      aria-label="Code"
      placeholder="Or type it here and press Enter"
      @keydown.enter="type"
    />
    <ul class="camera-capture-codes" aria-label="Codes">
      <li v-for="(entry, index) in codes" :key="index">{{ entry }}</li>
    </ul>
  </div>
</template>
