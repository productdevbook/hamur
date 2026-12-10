const fieldAttributes = {
  valid: 'data-valid',
  invalid: 'data-invalid',
  touched: 'data-touched',
  dirty: 'data-dirty',
  filled: 'data-filled',
  focused: 'data-focused',
} as const

export const FileUploadRootDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  required: 'data-required',
  dragging: 'data-dragging',
  documentDragging: 'data-document-dragging',
  processing: 'data-processing',
  maxReached: 'data-max-reached',
  ...fieldAttributes,
} as const
export const FileUploadDropzoneDataAttributes = {
  dragging: 'data-dragging',
  dragAccept: 'data-drag-accept',
  dragReject: 'data-drag-reject',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  ...fieldAttributes,
} as const
export const FileUploadTriggerDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  ...fieldAttributes,
} as const
export const FileUploadListDataAttributes = {
  rejected: 'data-rejected',
  empty: 'data-empty',
} as const
export const FileUploadItemDataAttributes = {
  rejected: 'data-rejected',
  status: 'data-status',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
} as const
export const FileUploadItemPreviewDataAttributes = { status: 'data-status' } as const
export const FileUploadItemRemoveDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
} as const
export const FileUploadClearDataAttributes = { disabled: 'data-disabled' } as const
