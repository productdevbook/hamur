import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  FieldRootState,
  FileUploadChangeReason,
  FileUploadDragVerdict,
  FileUploadError,
  FileUploadLabels,
  FileUploadRejection,
} from '@hamur/ui-core'
import type { FileUploadActions, FileUploadChangeDetails, FileUploadValidate } from '@hamur/ui-dom'

export type { FileUploadActions }
import type { PartProps } from '../internals/primitive.svelte'

export type FileUploadRootChangeEventReason = FileUploadChangeReason
export type FileUploadRootChangeEventDetails = FileUploadChangeDetails
export type FileUploadRootRejectEventReason = Exclude<
  FileUploadChangeReason,
  'item-remove-press' | 'clear-press' | 'none'
>
export type FileUploadRootRejectEventDetails = ChangeEventDetails<FileUploadRootRejectEventReason>
export type FileUploadRootLabels = FileUploadLabels
export type FileUploadRootRejection = FileUploadRejection
export type FileUploadRootValidate = FileUploadValidate

export interface FileUploadRootState extends FieldRootState {
  /** Whether the user should be unable to change the files. */
  readOnly: boolean
  /** Whether the user must add a file before submitting a form. */
  required: boolean
  /** Whether files are dragged over one of the Dropzones. */
  dragging: boolean
  /** Whether files are dragged anywhere over the document. */
  documentDragging: boolean
  /** Whether a dropped folder is being read or `validate` is pending. */
  processing: boolean
  /** Whether `multiple` is set and the value holds `maxFiles` files. */
  maxReached: boolean
}

export interface FileUploadRootProps extends PartProps<FileUploadRootState> {
  /** The files. Use when controlled. The value is shown and submitted as given. */
  value?: File[] | undefined
  /** The files when the component is initially rendered. Use when uncontrolled. */
  defaultValue?: File[] | undefined
  /**
   * Event handler called when the files change. `eventDetails.added` and
   * `eventDetails.removed` hold the files that joined and left the value.
   */
  onValueChange?:
    | ((value: File[], eventDetails: FileUploadRootChangeEventDetails) => void)
    | undefined
  /** Event handler called when files of an attempt are not added, each with its errors. */
  onFileReject?:
    | ((rejections: FileUploadRejection[], eventDetails: FileUploadRootRejectEventDetails) => void)
    | undefined
  /**
   * The file types accepted, as HTML's `accept` token string: MIME types, `type/*` wildcards
   * and extensions such as `.pdf`. Passed to the input and checked for every file.
   */
  accept?: string | undefined
  /**
   * Whether the value holds several files that new files join. Without it, a new file replaces
   * the one held.
   * @default false
   */
  multiple?: boolean | undefined
  /** With `multiple`, the most files the value holds. Files past the room left are rejected. */
  maxFiles?: number | undefined
  /** The largest file accepted, in bytes. */
  maxSize?: number | undefined
  /**
   * The smallest file accepted, in bytes.
   * @default 0
   */
  minSize?: number | undefined
  /**
   * Checks a file after the built-in checks pass. Returns `null` to accept it, or a message or
   * messages to reject it, also as a Promise.
   */
  validate?: FileUploadValidate | undefined
  /**
   * Whether the picker selects folders. Dropped folders are expanded either way.
   * @default false
   */
  directory?: boolean | undefined
  /** The camera a mobile picker opens, passed to the input. */
  capture?: 'user' | 'environment' | undefined
  /**
   * Whether files dropped on a Dropzone are added.
   * @default true
   */
  allowDrop?: boolean | undefined
  /**
   * Whether files pasted while focus is inside the component are added.
   * @default true
   */
  allowPaste?: boolean | undefined
  /**
   * Whether a file dropped outside every Dropzone and outside editable fields is prevented from
   * opening in the browser.
   * @default true
   */
  preventDocumentDrop?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the files. The controls stay focusable and the
   * files are submitted.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must add a file before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The texts, in English by default. `{name}`, `{count}`, `{reason}`, `{maxSize}`, `{minSize}`
   * and `{maxFiles}` are replaced.
   */
  labels?: Partial<FileUploadLabels> | undefined
  /** A ref to imperative actions: `add(files)`. */
  actionsRef?: { current: FileUploadActions | null } | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting sizes and counts.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the file input.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /** A ref to access the file input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  id?: string | undefined
}

export interface FileUploadDropzoneState extends FieldRootState {
  /** Whether the user should be unable to change the files. */
  readOnly: boolean
  /** Whether files are dragged over the Dropzone. */
  dragging: boolean
  /**
   * What a drop would do, as far as the drag tells: `accept`, `reject`, or `null` while unknown
   * or not dragging.
   */
  dragVerdict: FileUploadDragVerdict | null
}

export interface FileUploadDropzoneProps extends PartProps<FileUploadDropzoneState> {
  /**
   * Whether a press opens the picker, which makes the Dropzone a button. Ignored while the
   * Dropzone contains a Trigger.
   * @default true
   */
  openOnPress?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `true` when `render` is one.
   * @default false
   */
  nativeButton?: boolean | undefined
  id?: string | undefined
}

export interface FileUploadTriggerState extends FieldRootState {
  /** Whether the user should be unable to change the files. */
  readOnly: boolean
}

export interface FileUploadTriggerProps extends PartProps<FileUploadTriggerState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  id?: string | undefined
}

export interface FileUploadListState {
  /** Whether the list shows the last attempt's rejections. */
  rejected: boolean
  /** Whether the list has no files. */
  empty: boolean
}

export interface FileUploadListProps extends Pick<
  PartProps<FileUploadListState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * Whether the list shows the files of the last attempt that were not added, instead of the
   * value.
   * @default false
   */
  rejected?: boolean | undefined
  /** The item of a file: a snippet of the file and its index, rendered for each file, keyed by it. */
  children?: Snippet<[file: File, index: number]> | undefined
  [attribute: string]: unknown
}

export interface FileUploadItemState {
  /** The file. */
  file: File
  /** The file's name. */
  name: string
  /** The file's size in bytes. */
  size: number
  /** The file's MIME type. */
  type: string
  /** The file's relative path inside a folder, or an empty string. */
  path: string
  /** The file's position in its list. */
  index: number
  /** Whether the item is in the list of rejections. */
  rejected: boolean
  /** The errors of a rejected file. */
  errors: readonly FileUploadError[]
  /** The status the application set, such as `uploading`, `error` or `done`. */
  status: string | undefined
  /** Whether the file upload is disabled. */
  disabled: boolean
  /** Whether the file upload is read-only. */
  readOnly: boolean
}

export interface FileUploadItemProps extends PartProps<FileUploadItemState> {
  /** The file the item shows. */
  file: File
  /** Any status the application sets, such as `uploading`, `error` or `done`, as `data-status`. */
  status?: string | undefined
}

export interface FileUploadItemPreviewState {
  /** Whether the image is loading, loaded, or failed to load. */
  status: 'loading' | 'loaded' | 'error'
}

export interface FileUploadItemPreviewProps extends PartProps<FileUploadItemPreviewState> {
  /**
   * The image's text alternative. Empty by default, so the image is decorative beside the name.
   * @default ''
   */
  alt?: string | undefined
}

export interface FileUploadItemNameState {}

export interface FileUploadItemNameProps extends PartProps<FileUploadItemNameState> {}

export interface FileUploadItemSizeState {}

export interface FileUploadItemSizeProps extends Pick<
  PartProps<FileUploadItemSizeState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The text: a snippet of the formatted size and the size in bytes. */
  children?: Snippet<[formattedSize: string, bytes: number]> | undefined
  [attribute: string]: unknown
}

export interface FileUploadItemErrorState {}

export interface FileUploadItemErrorProps extends Pick<
  PartProps<FileUploadItemErrorState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /** The text: a snippet of the file's errors. By default, their messages joined. */
  children?: Snippet<[errors: readonly FileUploadError[]]> | undefined
  id?: string | undefined
  [attribute: string]: unknown
}

export interface FileUploadClearState {
  /**
   * Whether there are no files and no rejections to clear, or the file upload is disabled or
   * read-only.
   */
  disabled: boolean
}

export interface FileUploadClearProps extends PartProps<FileUploadClearState> {
  /**
   * Whether the button stays focusable while there is nothing to clear, so focus stays on it
   * after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface FileUploadItemRemoveState {
  /** Whether the file upload is disabled. */
  disabled: boolean
  /** Whether the file upload is read-only. */
  readOnly: boolean
}

export interface FileUploadItemRemoveProps extends PartProps<FileUploadItemRemoveState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}
