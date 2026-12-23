import { createSignal } from 'solid-js'
import { CameraCapture } from '@hamur/ui-solid/camera-capture'

export default function CameraCaptureDocumentExample() {
  const [scan, setScan] = createSignal<File | null>(null)
  return (
    <div class="camera-capture-demo">
      <p class="camera-capture-hint">Lay the page flat and fit all of it inside the frame.</p>
      <CameraCapture.Root
        class="camera-capture"
        facingMode="environment"
        fileName="document"
        onCapture={(file) => setScan(() => file)}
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
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => setScan(() => event.currentTarget.files?.[0] ?? null)}
        />
      </label>
      <p class="camera-capture-hint">
        {scan() ? `${scan()!.name}, ${Math.round(scan()!.size / 1000)} kB` : 'No document yet.'}
      </p>
    </div>
  )
}
