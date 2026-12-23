import { Component, DestroyRef, inject, signal } from '@angular/core'
import { CameraCapture } from '@hamur/ui-angular/camera-capture'
import { Dialog } from '@hamur/ui-angular/dialog'

@Component({
  selector: 'camera-capture-dialog-example',
  imports: [CameraCapture, Dialog],
  template: `
    <div class="camera-capture-demo">
      <div hamurDialogRoot [open]="open()" (openChange)="open.set($event.open)">
        <button hamurDialogTrigger class="button">Take a photo</button>
        <ng-template hamurDialogPortal>
          <div hamurDialogBackdrop class="camera-capture-backdrop"></div>
          <div hamurDialogPopup class="camera-capture-dialog">
            <h2 hamurDialogTitle class="camera-capture-heading">Take a photo</h2>
            <div
              hamurCameraCaptureRoot
              class="camera-capture"
              [autoStart]="true"
              (capture)="take($event.value)"
            >
              <div class="camera-capture-frame">
                <video hamurCameraCaptureVideo class="camera-capture-media"></video>
                <img hamurCameraCapturePreview class="camera-capture-media" />
                <div hamurCameraCaptureErrorMessage class="camera-capture-error"></div>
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
            <button hamurDialogClose class="button">Cancel</button>
          </div>
        </ng-template>
      </div>
      @if (photo()) {
        <img class="camera-capture-avatar" [src]="photo()" alt="The photo you took" />
      }
    </div>
  `,
})
export default class Example {
  readonly open = signal(false)
  readonly photo = signal('')

  constructor() {
    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.photo()))
  }

  take(file: File) {
    URL.revokeObjectURL(this.photo())
    this.photo.set(URL.createObjectURL(file))
    this.open.set(false)
  }
}
