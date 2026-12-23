<script lang="ts">
  import { CameraCapture } from '@hamur/ui-svelte/camera-capture'
  import { Dialog } from '@hamur/ui-svelte/dialog'

  let open = $state(false)
  let photo = $state('')
  $effect(() => {
    const url = photo
    return () => URL.revokeObjectURL(url)
  })
  const take = (file: File) => {
    photo = URL.createObjectURL(file)
    open = false
  }
</script>

<div class="camera-capture-demo">
  <Dialog.Root {open} onOpenChange={(next: boolean) => (open = next)}>
    <Dialog.Trigger class="button">Take a photo</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Backdrop class="camera-capture-backdrop" />
      <Dialog.Popup class="camera-capture-dialog">
        <Dialog.Title class="camera-capture-heading">Take a photo</Dialog.Title>
        <CameraCapture.Root class="camera-capture" autoStart onCapture={take}>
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
  {#if photo}
    <img class="camera-capture-avatar" src={photo} alt="The photo you took" />
  {/if}
</div>
