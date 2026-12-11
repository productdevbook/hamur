import { Component } from '@angular/core'
import { FileUpload } from '@hamur/ui-angular/file-upload'

@Component({
  selector: 'file-upload-example',
  imports: [FileUpload],
  template: `
    <div hamurFileUploadRoot class="file-upload" multiple [defaultValue]="files">
      <div hamurFileUploadDropzone class="file-upload-dropzone">
        Drop files here or click to browse
      </div>
      <ul hamurFileUploadList #list="hamurFileUploadList" class="file-upload-list">
        @for (file of list.files(); track file) {
          <li hamurFileUploadItem [file]="file" class="file-upload-item">
            <span hamurFileUploadItemName class="file-upload-name"></span>
            <span hamurFileUploadItemSize class="file-upload-size"></span>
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
      <button hamurFileUploadClear class="button file-upload-clear">Remove all</button>
    </div>
  `,
})
export default class Example {
  files = [new File(['%PDF-1.7'], 'brief.pdf', { type: 'application/pdf', lastModified: 0 })]
}
