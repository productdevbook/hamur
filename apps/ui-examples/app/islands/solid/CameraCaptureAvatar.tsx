import { createSignal, onCleanup, Show } from 'solid-js'
import { CameraCapture } from '@hamur/ui-solid/camera-capture'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-solid/image-cropper'

export default function CameraCaptureAvatarExample() {
  const cropper: { current: ImageCropperRootActions | null } = { current: null }
  const [photo, setPhoto] = createSignal<File | null>(null)
  const [avatar, setAvatar] = createSignal('')
  let url = ''
  onCleanup(() => URL.revokeObjectURL(url))
  const save = async () => {
    const blob = await cropper.current?.toBlob()
    if (!blob) return
    URL.revokeObjectURL(url)
    url = URL.createObjectURL(blob)
    setAvatar(url)
  }
  return (
    <div class="camera-capture-demo">
      <CameraCapture.Root class="camera-capture" onCapture={(file) => setPhoto(() => file)}>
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
      <Show when={photo()}>
        <ImageCropper.Root
          class="camera-capture-cropper"
          actionsRef={cropper}
          fixedArea
          shape="circle"
          aspectRatio={1}
        >
          <ImageCropper.Viewport class="camera-capture-viewport">
            <ImageCropper.Image src={photo()!} alt="The photo to crop" />
            <ImageCropper.Area class="camera-capture-area" />
          </ImageCropper.Viewport>
          <ImageCropper.Status />
        </ImageCropper.Root>
        <button type="button" class="button" onClick={save}>
          Save avatar
        </button>
      </Show>
      <Show when={avatar()}>
        <img class="camera-capture-avatar" src={avatar()} alt="Your avatar" />
      </Show>
    </div>
  )
}
