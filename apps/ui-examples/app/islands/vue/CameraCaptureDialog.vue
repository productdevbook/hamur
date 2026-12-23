<script setup lang="ts">
import { onUnmounted, ref, watch } from 'vue'
import { CameraCapture } from '@hamur/ui-vue/camera-capture'
import { Dialog } from '@hamur/ui-vue/dialog'

const open = ref(false)
const photo = ref('')
watch(photo, (_, previous) => URL.revokeObjectURL(previous))
onUnmounted(() => URL.revokeObjectURL(photo.value))
const take = (file: File) => {
  photo.value = URL.createObjectURL(file)
  open.value = false
}
</script>

<template>
  <div class="camera-capture-demo">
    <Dialog.Root v-model:open="open">
      <Dialog.Trigger class="button">Take a photo</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop class="camera-capture-backdrop" />
        <Dialog.Popup class="camera-capture-dialog">
          <Dialog.Title class="camera-capture-heading">Take a photo</Dialog.Title>
          <CameraCapture.Root class="camera-capture" auto-start @capture="take">
            <div class="camera-capture-frame">
              <CameraCapture.Video class="camera-capture-media" />
              <CameraCapture.Preview class="camera-capture-media" />
              <CameraCapture.ErrorMessage class="camera-capture-error" />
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
          <Dialog.Close class="button">Cancel</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
    <img v-if="photo" class="camera-capture-avatar" :src="photo" alt="The photo you took" />
  </div>
</template>
