<script lang="ts">
  import { CameraCapture } from '@hamur/ui-svelte/camera-capture'
  import { FileUpload, type FileUploadActions } from '@hamur/ui-svelte/file-upload'

  const upload: { current: FileUploadActions | null } = { current: null }
</script>

<div class="camera-capture-demo">
  <CameraCapture.Root class="camera-capture" onCapture={(file: File) => upload.current?.add([file])}>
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
  <FileUpload.Root class="camera-capture-upload" accept="image/*" actionsRef={upload}>
    <FileUpload.Trigger class="button">Choose a file instead</FileUpload.Trigger>
    <FileUpload.List class="camera-capture-files">
      {#snippet children(file: File)}
        <FileUpload.Item {file} class="camera-capture-file">
          <FileUpload.ItemPreview class="camera-capture-thumb" />
          <FileUpload.ItemName class="camera-capture-file-name" />
          <FileUpload.ItemRemove class="camera-capture-remove">×</FileUpload.ItemRemove>
        </FileUpload.Item>
      {/snippet}
    </FileUpload.List>
    <FileUpload.List rejected class="camera-capture-files">
      {#snippet children(file: File)}
        <FileUpload.Item {file} class="camera-capture-file">
          <FileUpload.ItemName class="camera-capture-file-name" />
          <FileUpload.ItemRemove class="camera-capture-remove">×</FileUpload.ItemRemove>
          <FileUpload.ItemError class="camera-capture-file-error" />
        </FileUpload.Item>
      {/snippet}
    </FileUpload.List>
  </FileUpload.Root>
</div>
