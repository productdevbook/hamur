import { Component } from '@angular/core'
import { CameraCapture } from '@hamur/ui-angular/camera-capture'
import { FileUpload, type FileUploadActions } from '@hamur/ui-angular/file-upload'

@Component({
  selector: 'camera-capture-example',
  imports: [CameraCapture, FileUpload],
  template: `
    <div class="camera-capture-demo">
      <div hamurCameraCaptureRoot class="camera-capture" (capture)="add($event.value)">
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
      <div hamurFileUploadRoot class="camera-capture-upload" accept="image/*" [actionsRef]="upload">
        <button hamurFileUploadTrigger class="button">Choose a file instead</button>
        <ul hamurFileUploadList #list="hamurFileUploadList" class="camera-capture-files">
          @for (file of list.files(); track file) {
            <li hamurFileUploadItem [file]="file" class="camera-capture-file">
              <img hamurFileUploadItemPreview class="camera-capture-thumb" />
              <span hamurFileUploadItemName class="camera-capture-file-name"></span>
              <button hamurFileUploadItemRemove class="camera-capture-remove">×</button>
            </li>
          }
        </ul>
        <ul
          hamurFileUploadList
          rejected
          #rejected="hamurFileUploadList"
          class="camera-capture-files"
        >
          @for (file of rejected.files(); track file) {
            <li hamurFileUploadItem [file]="file" class="camera-capture-file">
              <span hamurFileUploadItemName class="camera-capture-file-name"></span>
              <button hamurFileUploadItemRemove class="camera-capture-remove">×</button>
              <span hamurFileUploadItemError class="camera-capture-file-error"></span>
            </li>
          }
        </ul>
      </div>
    </div>
  `,
})
export default class Example {
  upload: { current: FileUploadActions | null } = { current: null }

  add(file: File) {
    this.upload.current?.add([file])
  }
}
