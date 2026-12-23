<script setup lang="ts">
import { onUnmounted, ref, shallowRef, watch } from 'vue'
import { CameraCapture } from '@hamur/ui-vue/camera-capture'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-vue/image-cropper'

const cropper: { current: ImageCropperRootActions | null } = { current: null }
const photo = shallowRef<File | null>(null)
const avatar = ref('')
watch(avatar, (_, previous) => URL.revokeObjectURL(previous))
onUnmounted(() => URL.revokeObjectURL(avatar.value))
const save = async () => {
  const blob = await cropper.current?.toBlob()
  if (blob) avatar.value = URL.createObjectURL(blob)
}
</script>

<template>
  <div class="camera-capture-demo">
    <CameraCapture.Root class="camera-capture" @capture="(file: File) => (photo = file)">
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
    <template v-if="photo">
      <ImageCropper.Root
        class="camera-capture-cropper"
        :actions-ref="cropper"
        fixed-area
        shape="circle"
        :aspect-ratio="1"
      >
        <ImageCropper.Viewport class="camera-capture-viewport">
          <ImageCropper.Image :src="photo" alt="The photo to crop" />
          <ImageCropper.Area class="camera-capture-area" />
        </ImageCropper.Viewport>
        <ImageCropper.Status />
      </ImageCropper.Root>
      <button type="button" class="button" @click="save">Save avatar</button>
    </template>
    <img v-if="avatar" class="camera-capture-avatar" :src="avatar" alt="Your avatar" />
  </div>
</template>
