import type {
  ChangeEventDetails,
  FileUploadChangeReason,
  FileUploadRejection,
} from '@hamur/ui-core'

export type FileUploadRootChangeEventReason = FileUploadChangeReason
export type FileUploadRootChangeEventDetails =
  ChangeEventDetails<FileUploadRootChangeEventReason> & {
    /** The files that joined the value. */
    added: File[]
    /** The files the value no longer holds. */
    removed: File[]
  }
export type FileUploadRootRejectEventReason = Exclude<
  FileUploadChangeReason,
  'item-remove-press' | 'clear-press' | 'none'
>
export type FileUploadRootRejectEventDetails = ChangeEventDetails<FileUploadRootRejectEventReason>

/**
 * `valueChange`: the files change. `details.added` and `details.removed` hold the files that
 * joined and left the value; `details.cancel()` keeps the value.
 */
export interface FileUploadValueChangeEvent {
  value: File[]
  details: FileUploadRootChangeEventDetails
}

/** `fileReject`: files of an attempt are not added, each with its errors. */
export interface FileUploadFileRejectEvent {
  rejections: FileUploadRejection[]
  details: FileUploadRootRejectEventDetails
}
