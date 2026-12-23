'use client'
import * as React from 'react'
import type { FileUploadChangeReason, FileUploadLabels, FileUploadRejection } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { FileUploadFieldLink, fileUploadPrimitive, fileUploadTags } from '@hamur/ui-dom/file-upload'
import type { FileUploadActions, FileUploadValidate } from '@hamur/ui-dom/file-upload'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { createParts, holdWrites, memo, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { FieldRootState } from '../../field/root/FieldRoot'

const linkOf = memo((instance: AnyInstance) => new FileUploadFieldLink(instance))
const selectValue = (state: { value: readonly File[] }) => state.value

/** The file input: the picker and the form value, which the Field validates. */
function Input(props: { instance: AnyInstance; inputRef: unknown }) {
  const { validation } = useFieldRootContext()
  return usePart(
    props.instance,
    'input',
    { ref: [props.inputRef, validation.inputRef], suppressHydrationWarning: true },
    'input',
  )
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/** The Root's Field side, and the file input and the status region as its last children. */
const fileUploadField: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useLabelableId({ id: options.id as string | undefined })
  const value = useSelect(instance, selectValue)
  const link = linkOf(instance)
  const input = { id, field, form, labelable, scope: undefined } as unknown as GroupFieldInput
  holdWrites(instance, () => link.write(input))
  const { inputRef, children, ...rest } = props
  return {
    props: {
      ...rest,
      children: (
        <React.Fragment>
          {children as React.ReactNode}
          <Input instance={instance} inputRef={inputRef} />
          <Status instance={instance} />
        </React.Fragment>
      ),
    },
    commit: () => link.sync(input),
    deps: [props, value, field, form, labelable, id],
  }
}

export const fileUploadParts = createParts(fileUploadPrimitive, fileUploadTags, fileUploadField)
const Root = fileUploadParts.Root as unknown as React.FC<Record<string, unknown>>

/**
 * Groups the parts of a file upload and holds its files. Renders the visually hidden file input
 * that is both the picker and the form value, and the status region that announces changes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export const FileUploadRoot = function FileUploadRoot(props: FileUploadRoot.Props) {
  return <Root {...(props as object)} formatLocale={useFormatLocale(props.locale)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<FileUploadRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface FileUploadRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the files.
   */
  readOnly: boolean
  /**
   * Whether the user must add a file before submitting a form.
   */
  required: boolean
  /**
   * Whether files are dragged over one of the Dropzones.
   */
  dragging: boolean
  /**
   * Whether files are dragged anywhere over the document.
   */
  documentDragging: boolean
  /**
   * Whether a dropped folder is being read or `validate` is pending.
   */
  processing: boolean
  /**
   * Whether `multiple` is set and the value holds `maxFiles` files.
   */
  maxReached: boolean
}

export interface FileUploadRootProps extends Omit<
  BaseUIComponentProps<'div', FileUploadRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The files. Use when controlled. The value is shown and submitted as given.
   */
  value?: File[] | undefined
  /**
   * The files when the component is initially rendered. Use when uncontrolled.
   */
  defaultValue?: File[] | undefined
  /**
   * Event handler called when the files change. `eventDetails.added` and
   * `eventDetails.removed` hold the files that joined and left the value.
   */
  onValueChange?:
    | ((value: File[], eventDetails: FileUploadRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when files of an attempt are not added, each with its errors.
   */
  onFileReject?:
    | ((rejections: FileUploadRejection[], eventDetails: FileUploadRoot.RejectEventDetails) => void)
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
  /**
   * With `multiple`, the most files the value holds. Files past the room left are rejected.
   */
  maxFiles?: number | undefined
  /**
   * The largest file accepted, in bytes.
   */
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
  /**
   * The camera a mobile picker opens, passed to the input.
   */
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
  /**
   * A ref to imperative actions: `add(files)`.
   */
  actionsRef?: React.RefObject<FileUploadActions | null> | undefined
  /**
   * The locale used by `Intl.NumberFormat` when formatting sizes and counts.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the file input.
   * Useful when the component is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to access the file input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type FileUploadRootChangeEventReason = FileUploadChangeReason
export type FileUploadRootChangeEventDetails = BaseUIChangeEventDetails<
  FileUploadRoot.ChangeEventReason,
  { added: File[]; removed: File[] }
>
export type FileUploadRootRejectEventReason = Exclude<
  FileUploadChangeReason,
  'item-remove-press' | 'clear-press' | 'none'
>
export type FileUploadRootRejectEventDetails =
  BaseUIChangeEventDetails<FileUploadRoot.RejectEventReason>

export namespace FileUploadRoot {
  export type State = FileUploadRootState
  export type Props = FileUploadRootProps
  export type ChangeEventReason = FileUploadRootChangeEventReason
  export type ChangeEventDetails = FileUploadRootChangeEventDetails
  export type RejectEventReason = FileUploadRootRejectEventReason
  export type RejectEventDetails = FileUploadRootRejectEventDetails
  export type Labels = FileUploadLabels
  export type Rejection = FileUploadRejection
  export type Validate = FileUploadValidate
  export type Actions = FileUploadActions
}
