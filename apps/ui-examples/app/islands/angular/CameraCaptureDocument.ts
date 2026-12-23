import { Component, signal } from '@angular/core'
import { CameraCapture } from '@hamur/ui-angular/camera-capture'

@Component({
  selector: 'camera-capture-document-example',
  imports: [CameraCapture],
  template: `
    <div class="camera-capture-demo">
      <p class="camera-capture-hint">Lay the page flat and fit all of it inside the frame.</p>
      <div
        hamurCameraCaptureRoot
        class="camera-capture"
        facingMode="environment"
        fileName="document"
        (capture)="show($event.value)"
      >
        <div class="camera-capture-frame">
          <video hamurCameraCaptureVideo class="camera-capture-media"></video>
          <img hamurCameraCapturePreview class="camera-capture-media" />
          <div hamurCameraCaptureErrorMessage class="camera-capture-error"></div>
          <div class="camera-capture-guide" aria-hidden="true"></div>
        </div>
        <div class="camera-capture-controls">
          <button hamurCameraCaptureStartTrigger class="button">Start camera</button>
          <button hamurCameraCaptureCaptureTrigger class="button">Take photo</button>
          <button hamurCameraCaptureRetakeTrigger class="button">Retake</button>
          <button hamurCameraCaptureConfirmTrigger class="button">Use photo</button>
          <button hamurCameraCaptureStopTrigger class="button">Stop camera</button>
          <select hamurCameraCaptureDeviceSelect class="camera-capture-select"></select>
        </div>
      </div>
      <label class="camera-capture-hint">
        Or choose a file
        <input
          #field
          type="file"
          accept="image/*"
          capture="environment"
          (change)="show(field.files?.[0])"
        />
      </label>
      <p class="camera-capture-hint">{{ result() }}</p>
    </div>
  `,
})
export default class Example {
  readonly result = signal('No document yet.')

  show(scan: File | undefined) {
    this.result.set(scan ? `${scan.name}, ${Math.round(scan.size / 1000)} kB` : 'No document yet.')
  }
}
