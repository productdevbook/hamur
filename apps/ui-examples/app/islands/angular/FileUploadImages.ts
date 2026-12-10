import { Component } from '@angular/core'
import { Field } from '@hamur/ui-angular/field'
import { FileUpload } from '@hamur/ui-angular/file-upload'

@Component({
  selector: 'file-upload-images-example',
  imports: [Field, FileUpload],
  template: `
    <div hamurFieldRoot class="field">
      <label hamurFieldLabel class="file-upload-label">Photos</label>
      <div
        hamurFileUploadRoot
        class="file-upload"
        multiple
        accept="image/*"
        [maxFiles]="4"
        [maxSize]="1000000"
      >
        <div hamurFileUploadDropzone class="file-upload-dropzone">
          Drop images here or
          <button hamurFileUploadTrigger class="button">Choose images</button>
        </div>
        <ul hamurFileUploadList #list="hamurFileUploadList" class="file-upload-grid">
          @for (file of list.files(); track file) {
            <li hamurFileUploadItem [file]="file" class="file-upload-tile">
              <img hamurFileUploadItemPreview class="file-upload-preview" />
              <span hamurFileUploadItemName class="file-upload-name"></span>
              <button hamurFileUploadItemRemove class="file-upload-remove">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </li>
          }
        </ul>
        <ul hamurFileUploadList rejected #rejected="hamurFileUploadList" class="file-upload-list">
          @for (file of rejected.files(); track file) {
            <li hamurFileUploadItem [file]="file" class="file-upload-item">
              <span hamurFileUploadItemName class="file-upload-name"></span>
              <span hamurFileUploadItemError class="file-upload-error"></span>
              <button hamurFileUploadItemRemove class="file-upload-remove">
                <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </button>
            </li>
          }
        </ul>
      </div>
      <p hamurFieldDescription class="muted">Up to 4 images, 1 MB each.</p>
    </div>
  `,
})
export default class Example {}
