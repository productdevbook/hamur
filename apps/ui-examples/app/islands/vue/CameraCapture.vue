<script setup lang="ts">
import { CameraCapture } from '@hamur/ui-vue/camera-capture'
import { FileUpload, type FileUploadActions } from '@hamur/ui-vue/file-upload'

const upload: { current: FileUploadActions | null } = { current: null }
const add = (file: File) => upload.current?.add([file])
</script>

<template>
  <div class="camera-capture-demo">
    <CameraCapture.Root class="camera-capture" @capture="add">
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
    <FileUpload.Root class="camera-capture-upload" accept="image/*" :actions-ref="upload">
      <FileUpload.Trigger class="button">Choose a file instead</FileUpload.Trigger>
      <FileUpload.List class="camera-capture-files">
        <template #item="file">
          <FileUpload.Item :file="file" class="camera-capture-file">
            <FileUpload.ItemPreview class="camera-capture-thumb" />
            <FileUpload.ItemName class="camera-capture-file-name" />
            <FileUpload.ItemRemove class="camera-capture-remove">×</FileUpload.ItemRemove>
          </FileUpload.Item>
        </template>
      </FileUpload.List>
      <FileUpload.List rejected class="camera-capture-files">
        <template #item="file">
          <FileUpload.Item :file="file" class="camera-capture-file">
            <FileUpload.ItemName class="camera-capture-file-name" />
            <FileUpload.ItemRemove class="camera-capture-remove">×</FileUpload.ItemRemove>
            <FileUpload.ItemError class="camera-capture-file-error" />
          </FileUpload.Item>
        </template>
      </FileUpload.List>
    </FileUpload.Root>
  </div>
</template>
