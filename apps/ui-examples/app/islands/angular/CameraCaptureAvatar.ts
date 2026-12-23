import { Component, DestroyRef, inject, signal } from '@angular/core'
import { CameraCapture } from '@hamur/ui-angular/camera-capture'
import { ImageCropper, type ImageCropperRootActions } from '@hamur/ui-angular/image-cropper'

@Component({
  selector: 'camera-capture-avatar-example',
  imports: [CameraCapture, ImageCropper],
  template: `
    <div class="camera-capture-demo">
      <div hamurCameraCaptureRoot class="camera-capture" (capture)="photo.set($event.value)">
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
      @if (photo(); as file) {
        <div
          hamurImageCropperRoot
          class="camera-capture-cropper"
          [actionsRef]="cropper"
          [fixedArea]="true"
          shape="circle"
          [aspectRatio]="1"
        >
          <div hamurImageCropperViewport class="camera-capture-viewport">
            <img hamurImageCropperImage [src]="file" alt="The photo to crop" />
            <div hamurImageCropperArea class="camera-capture-area"></div>
          </div>
          <div hamurImageCropperStatus></div>
        </div>
        <button type="button" class="button" (click)="save()">Save avatar</button>
      }
      @if (avatar()) {
        <img class="camera-capture-avatar" [src]="avatar()" alt="Your avatar" />
      }
    </div>
  `,
})
export default class Example {
  cropper: { current: ImageCropperRootActions | null } = { current: null }
  readonly photo = signal<File | null>(null)
  readonly avatar = signal('')

  constructor() {
    inject(DestroyRef).onDestroy(() => URL.revokeObjectURL(this.avatar()))
  }

  async save() {
    const blob = await this.cropper.current?.toBlob()
    if (!blob) return
    URL.revokeObjectURL(this.avatar())
    this.avatar.set(URL.createObjectURL(blob))
  }
}
