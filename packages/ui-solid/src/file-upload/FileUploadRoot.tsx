import {
  createComponent,
  createEffect,
  createRenderEffect,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  FileUploadChangeReason,
  FileUploadLabels,
  FileUploadRejection,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { FileUploadFieldLink, fileUploadPrimitive, fileUploadTags } from '@hamur/ui-dom/file-upload'
import type { FileUploadActions, FileUploadValidate } from '@hamur/ui-dom/file-upload'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import {
  useFieldContext,
  useFormContext,
  useLabelableContext,
  useLabelableId,
} from '../internals/field'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'

const selectValue = (state: { value: readonly File[] }) => state.value

/** The file input: the picker and the form value, which the Field validates. */
function Input(props: { instance: AnyInstance; inputRef: RefInput<HTMLInputElement> }) {
  const { validation } = useFieldContext()
  onCleanup(() => {
    validation.inputRef.current = null
    applyRefs(props.inputRef, null)
  })
  return usePart(
    props.instance,
    'input',
    {
      ref: (element: HTMLInputElement) => {
        validation.inputRef.current = element
        applyRefs(
          untrack(() => props.inputRef),
          element,
        )
      },
    },
    'input',
  )
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/**
 * The Root is its Field's control (`FileUploadFieldLink`): written in render, synced after it. Its
 * file input and the status region are its last children.
 */
const fileUploadField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const inputId = useLabelableId({ id: () => options.id })
  const value = useSelect(instance, selectValue)
  const link = new FileUploadFieldLink(instance)
  const input = {
    get id() {
      return inputId() as string
    },
    field,
    form,
    labelable,
    scope: undefined,
  } as unknown as Parameters<FileUploadFieldLink['write']>[0]
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, input.id, undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        input.id,
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  const lastChildren = () => [
    createComponent(Input, {
      instance,
      get inputRef() {
        return options.inputRef
      },
    }),
    createComponent(Status, { instance }),
  ]
  return {
    props: merge(omit(props, 'inputRef'), {
      get children() {
        const children = props.children
        return (state: unknown) => [
          typeof children === 'function' && children.length
            ? () => (children as (state: unknown) => JSX.Element)(state)
            : children,
          ...lastChildren(),
        ]
      },
    }),
  }
}

export const fileUploadParts = createParts(
  fileUploadPrimitive,
  fileUploadTags,
  fileUploadField,
  (props) => {
    const formatLocale = useFormatLocale(() => props.locale)
    return () => ({ formatLocale: formatLocale() })
  },
)

/**
 * Groups the parts of a file upload and holds its files. Renders the visually hidden file input
 * that is both the picker and the form value, and the status region that announces changes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI File Upload](https://base-ui.com/react/components/file-upload)
 */
export function FileUploadRoot(props: FileUploadRootProps): JSX.Element {
  return createComponent(fileUploadParts.Root, props as never)
}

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

export type FileUploadRootChangeEventReason = FileUploadChangeReason
export type FileUploadRootChangeEventDetails =
  CoreChangeEventDetails<FileUploadRootChangeEventReason> & {
    /** The files that joined the value. */
    added: File[]
    /** The files the value no longer holds. */
    removed: File[]
  }
export type FileUploadRootRejectEventReason = Exclude<
  FileUploadChangeReason,
  'item-remove-press' | 'clear-press' | 'none'
>
export type FileUploadRootRejectEventDetails =
  CoreChangeEventDetails<FileUploadRootRejectEventReason>

export interface FileUploadRootProps
  extends
    PartProps<FileUploadRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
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
    | ((value: File[], eventDetails: FileUploadRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when files of an attempt are not added, each with its errors.
   */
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
  /** A ref to imperative actions: `add(files)`. */
  actionsRef?: { current: FileUploadActions | null } | undefined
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
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
}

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
