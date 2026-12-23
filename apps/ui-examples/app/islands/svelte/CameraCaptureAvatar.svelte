<script lang="ts">
  import { CameraCapture } from '@hamur/ui-svelte/camera-capture'
  import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-svelte/image-cropper'

  const cropper: { current: ImageCropperRootActions | null } = { current: null }
  let photo = $state.raw<File | null>(null)
  let avatar = $state('')
  $effect(() => {
    const url = avatar
    return () => URL.revokeObjectURL(url)
  })
  const save = async () => {
    const blob = await cropper.current?.toBlob()
    if (blob) avatar = URL.createObjectURL(blob)
  }
</script>

<div class="camera-capture-demo">
  <CameraCapture.Root class="camera-capture" onCapture={(file: File) => (photo = file)}>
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
  {#if photo}
    <ImageCropper.Root
      class="camera-capture-cropper"
      actionsRef={cropper}
      fixedArea
      shape="circle"
      aspectRatio={1}
    >
      <ImageCropper.Viewport class="camera-capture-viewport">
        <ImageCropper.Image src={photo} alt="The photo to crop" />
        <ImageCropper.Area class="camera-capture-area" />
      </ImageCropper.Viewport>
      <ImageCropper.Status />
    </ImageCropper.Root>
    <button type="button" class="button" onclick={save}>Save avatar</button>
  {/if}
  {#if avatar}
    <img class="camera-capture-avatar" src={avatar} alt="Your avatar" />
  {/if}
</div>
