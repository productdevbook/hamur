<script setup lang="ts">
import { shallowRef } from 'vue'
import { CameraCapture } from '@hamur/ui-vue/camera-capture'

const scan = shallowRef<File | null>(null)
const choose = (event: Event) => {
  scan.value = (event.target as HTMLInputElement).files?.[0] ?? null
}
</script>

<template>
  <div class="camera-capture-demo">
    <p class="camera-capture-hint">Lay the page flat and fit all of it inside the frame.</p>
    <CameraCapture.Root
      class="camera-capture"
      facing-mode="environment"
      file-name="document"
      @capture="(file: File) => (scan = file)"
    >
      <div class="camera-capture-frame">
        <CameraCapture.Video class="camera-capture-media" />
        <CameraCapture.Preview class="camera-capture-media" />
        <CameraCapture.ErrorMessage class="camera-capture-error" />
        <div class="camera-capture-guide" aria-hidden="true"></div>
      </div>
      <div class="camera-capture-controls">
        <CameraCapture.StartTrigger class="button">Start camera</CameraCapture.StartTrigger>
        <CameraCapture.CaptureTrigger class="button">Take photo</CameraCapture.CaptureTrigger>
        <CameraCapture.RetakeTrigger class="button">Retake</CameraCapture.RetakeTrigger>
        <CameraCapture.ConfirmTrigger class="button">Use photo</CameraCapture.ConfirmTrigger>
        <CameraCapture.StopTrigger class="button">Stop camera</CameraCapture.StopTrigger>
        <CameraCapture.DeviceSelect class="camera-capture-select" />
      </div>
    </CameraCapture.Root>
    <label class="camera-capture-hint">
      Or choose a file
      <input type="file" accept="image/*" capture="environment" @change="choose" />
    </label>
    <p class="camera-capture-hint">
      {{ scan ? `${scan.name}, ${Math.round(scan.size / 1000)} kB` : 'No document yet.' }}
    </p>
  </div>
</template>
