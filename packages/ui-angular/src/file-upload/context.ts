import { InjectionToken } from '@angular/core'
import type { Signal } from '@angular/core'
import type { FileUploadPartItem } from '@hamur/ui-dom/file-upload'

/** What a List shares with its Items. */
export interface FileUploadListContextValue {
  /** Whether the list shows the last attempt's rejections. */
  rejected: Signal<boolean>
  /** The files of the list. */
  files: Signal<readonly File[]>
}

export const FILE_UPLOAD_LIST = new InjectionToken<FileUploadListContextValue>(
  'BaseUiFileUploadList',
)

/** What a Dropzone shares with a Trigger inside it. */
export interface FileUploadDropzoneContextValue {
  /** The Dropzone's key, which the Trigger gives the primitive as its `zone`. */
  key: string
}

export const FILE_UPLOAD_DROPZONE = new InjectionToken<FileUploadDropzoneContextValue>(
  'BaseUiFileUploadDropzone',
)

/** What an Item shares with the parts inside it, once its inputs are bound. */
export interface FileUploadItemContextValue {
  item: Signal<FileUploadPartItem>
}

export const FILE_UPLOAD_ITEM = new InjectionToken<FileUploadItemContextValue>(
  'BaseUiFileUploadItem',
)
