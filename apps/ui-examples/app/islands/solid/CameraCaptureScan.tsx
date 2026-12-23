import { createSignal, For, onSettled, Show } from 'solid-js'
import type { CameraCaptureCode } from '@hamur/ui-core'
import { CameraCapture } from '@hamur/ui-solid/camera-capture'

interface Detector {
  detect(source: HTMLVideoElement): Promise<CameraCaptureCode[]>
}

export default function CameraCaptureScanExample() {
  const [detector, setDetector] = createSignal<Detector>()
  const [missing, setMissing] = createSignal(false)
  const [codes, setCodes] = createSignal<string[]>([])
  onSettled(() => {
    const Native = (window as { BarcodeDetector?: new () => Detector }).BarcodeDetector
    if (Native) setDetector(new Native())
    else setMissing(true)
  })
  const add = (values: string[]) => setCodes((previous) => [...previous, ...values])
  return (
    <div class="camera-capture-demo">
      <CameraCapture.Root
        class="camera-capture"
        facingMode="environment"
        detector={detector()}
        onDetect={(found) => add(found.map((each) => each.rawValue))}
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
      <Show when={missing()}>
        <p class="camera-capture-hint">
          This browser has no BarcodeDetector. Pass a polyfill with the same detect method.
        </p>
      </Show>
      <input
        class="camera-capture-code-field"
        aria-label="Code"
        placeholder="Or type it here and press Enter"
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || !event.currentTarget.value) return
          add([event.currentTarget.value])
          event.currentTarget.value = ''
        }}
      />
      <ul class="camera-capture-codes" aria-label="Codes">
        <For each={codes()}>{(entry) => <li>{entry}</li>}</For>
      </ul>
    </div>
  )
}
