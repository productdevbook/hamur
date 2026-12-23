import { Component, afterNextRender, signal } from '@angular/core'
import type { CameraCaptureCode } from '@hamur/ui-core'
import { CameraCapture } from '@hamur/ui-angular/camera-capture'

interface Detector {
  detect(source: HTMLVideoElement): Promise<CameraCaptureCode[]>
}

@Component({
  selector: 'camera-capture-scan-example',
  imports: [CameraCapture],
  template: `
    <div class="camera-capture-demo">
      <div
        hamurCameraCaptureRoot
        class="camera-capture"
        facingMode="environment"
        [detector]="detector()"
        (detect)="found($event.value)"
      >
        <div class="camera-capture-frame">
          <video hamurCameraCaptureVideo class="camera-capture-media"></video>
          <div hamurCameraCaptureErrorMessage class="camera-capture-error"></div>
        </div>
        <div class="camera-capture-controls">
          <button hamurCameraCaptureStartTrigger class="button">Start scanning</button>
          <button hamurCameraCaptureStopTrigger class="button">Stop camera</button>
          <select hamurCameraCaptureDeviceSelect class="camera-capture-select"></select>
        </div>
      </div>
      @if (missing()) {
        <p class="camera-capture-hint">
          This browser has no BarcodeDetector. Pass a polyfill with the same detect method.
        </p>
      }
      <input
        #field
        class="camera-capture-code-field"
        aria-label="Code"
        placeholder="Or type it here and press Enter"
        (keydown.enter)="type(field)"
      />
      <ul class="camera-capture-codes" aria-label="Codes">
        @for (entry of codes(); track $index) {
          <li>{{ entry }}</li>
        }
      </ul>
    </div>
  `,
})
export default class Example {
  readonly detector = signal<Detector | undefined>(undefined)
  readonly missing = signal(false)
  readonly codes = signal<string[]>([])

  constructor() {
    afterNextRender(() => {
      const Native = (window as { BarcodeDetector?: new () => Detector }).BarcodeDetector
      if (Native) this.detector.set(new Native())
      else this.missing.set(true)
    })
  }

  found(next: CameraCaptureCode[]) {
    this.codes.update((previous) => [...previous, ...next.map((each) => each.rawValue)])
  }

  type(field: HTMLInputElement) {
    if (!field.value) return
    this.codes.update((previous) => [...previous, field.value])
    field.value = ''
  }
}
