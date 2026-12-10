import { Component } from '@angular/core'
import {
  FileUpload,
  FileUploadClear,
  FileUploadDropzone,
  FileUploadItem,
  FileUploadItemError,
  FileUploadItemName,
  FileUploadItemPreview,
  FileUploadItemRemove,
  FileUploadItemSize,
  FileUploadList,
} from '@hamur/ui/angular/file-upload/file-upload'

// shadcn has no File Upload; the content follows the headless File Upload's demo.
@Component({
  selector: 'ui-file-upload-demo',
  imports: [
    FileUpload,
    FileUploadClear,
    FileUploadDropzone,
    FileUploadItem,
    FileUploadItemError,
    FileUploadItemName,
    FileUploadItemPreview,
    FileUploadItemRemove,
    FileUploadItemSize,
    FileUploadList,
  ],
  template: `
    <div uiFileUpload multiple accept="image/*" [maxFiles]="5" class="w-md max-w-full">
      <div uiFileUploadDropzone>Drop up to five images here or click to browse</div>
      <ul uiFileUploadList #files="uiFileUploadList">
        @for (file of files.files(); track file) {
          <li uiFileUploadItem [file]="file">
            <img uiFileUploadItemPreview />
            <span uiFileUploadItemName></span>
            <span uiFileUploadItemSize></span>
            <button uiFileUploadItemRemove></button>
          </li>
        }
      </ul>
      <ul uiFileUploadList rejected #rejected="uiFileUploadList">
        @for (file of rejected.files(); track file) {
          <li uiFileUploadItem [file]="file">
            <span uiFileUploadItemName></span>
            <span uiFileUploadItemError></span>
            <button uiFileUploadItemRemove></button>
          </li>
        }
      </ul>
      <button uiFileUploadClear></button>
    </div>
  `,
})
export default class Example {}
