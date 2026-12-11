import { Component } from '@angular/core'
import { FileUpload } from '@hamur/ui-angular/file-upload'

@Component({
  selector: 'file-upload-compact-example',
  imports: [FileUpload],
  template: `
    <div hamurFileUploadRoot class="file-upload-compact" accept="image/*">
      <button hamurFileUploadTrigger class="button">Upload avatar</button>
      <ul hamurFileUploadList #list="hamurFileUploadList" class="file-upload-inline">
        @for (file of list.files(); track file) {
          <li hamurFileUploadItem [file]="file" class="file-upload-chip">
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
      <ul hamurFileUploadList rejected #rejected="hamurFileUploadList" class="file-upload-inline">
        @for (file of rejected.files(); track file) {
          <li hamurFileUploadItem [file]="file" class="file-upload-chip">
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
  `,
})
export default class Example {}
