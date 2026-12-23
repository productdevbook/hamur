import {
  Fragment,
  computed,
  createTextVNode,
  getCurrentInstance,
  h,
  inject,
  onUnmounted,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  useId,
  watch,
} from 'vue'
import type { ComputedRef, InjectionKey, VNode } from 'vue'
import { getFileUploadErrorText, getFileUploadId } from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  FieldRootState,
  FileUploadChangeReason,
  FileUploadDragVerdict,
  FileUploadError,
  FileUploadLabels,
  FileUploadRejection,
} from '@hamur/ui-core'
import {
  FileUploadFieldLink,
  fileUploadPrimitive,
  fileUploadTags,
  getFileUploadItemSize,
  getFileUploadPartItemState,
} from '@hamur/ui-dom/file-upload'
import type {
  FileUploadActions,
  FileUploadApi,
  FileUploadOptions,
  FileUploadPartItem,
  FileUploadValidate,
} from '@hamur/ui-dom/file-upload'
import { useFieldContext, useLabelableId } from '../internals'
import { labelledLife } from '../labelledLife'
import { withProps, withState } from '../listbox/lives'
import { createParts, useSelect as useState, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { groupControl, heldValue, useHiddenInput, useSelect } from '../primitive-form'
import type { InputRef } from '../primitive-form'
import { isHydrating, useFormatLocale } from '../server'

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
export interface FileUploadTriggerState extends FieldRootState {
  /** Whether the user should be unable to change the files. */
  readOnly: boolean
}
export interface FileUploadListState {
  /** Whether the list shows the last attempt's rejections. */
  rejected: boolean
  /** Whether the list has no files. */
  empty: boolean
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
export interface FileUploadItemPreviewState {
  /** Whether the image is loading, loaded, or failed to load. */
  status: 'loading' | 'loaded' | 'error'
}
export interface FileUploadItemNameState {}
export interface FileUploadItemSizeState {}
export interface FileUploadItemErrorState {}
export interface FileUploadItemRemoveState {
  /** Whether the file upload is disabled. */
  disabled: boolean
  /** Whether the file upload is read-only. */
  readOnly: boolean
}
export interface FileUploadClearState {
  /**
   * Whether there are no files and no rejections to clear, or the file upload is disabled or
   * read-only.
   */
  disabled: boolean
}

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
export type FileUploadRootLabels = FileUploadLabels
export type FileUploadRootRejection = FileUploadRejection
export type FileUploadRootValidate = FileUploadValidate
export type { FileUploadActions }

const FIELD_ATTRIBUTES = {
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
  ...FIELD_ATTRIBUTES,
} as const
export const FileUploadDropzoneDataAttributes = {
  dragging: 'data-dragging',
  dragAccept: 'data-drag-accept',
  dragReject: 'data-drag-reject',
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  ...FIELD_ATTRIBUTES,
} as const
export const FileUploadTriggerDataAttributes = {
  disabled: 'data-disabled',
  readonly: 'data-readonly',
  ...FIELD_ATTRIBUTES,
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

const MISSING_ITEM =
  'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.'

const ZoneKey: InjectionKey<string> = Symbol('FileUploadDropzone')
const ListKey: InjectionKey<() => boolean> = Symbol('FileUploadList')
interface ItemContext {
  readonly item: ComputedRef<FileUploadPartItem>
  /** Whether the Item's element is bound, which its ItemPreview waits for. */
  readonly bound: { readonly value: boolean }
}
const ItemKey: InjectionKey<ItemContext> = Symbol('FileUploadItem')

const group = groupControl(FileUploadFieldLink, {
  scoped: false,
  controlId: (props) => useLabelableId({ id: () => props.id as string | undefined }),
})
const heldFiles = heldValue('value')

/**
 * The Root is its Field's control (the Dropzone or the Trigger is the labelled element); the file
 * input and the status region are its last children. `inputRef` is the file input's.
 */
const root: RootCapability<{ inputRef?: InputRef | undefined }> = {
  props: { inputRef: { type: [Object, Function], default: undefined } },
  before(props, attrs, changes) {
    const files = heldFiles.before(props, attrs, changes)
    const formatLocale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    return () => ({ ...files(), formatLocale: formatLocale.value })
  },
  setup(instance, props, attrs, expose, sync) {
    heldFiles.sync(props, sync)
    const control = group.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const input = useHiddenInput(instance, validation, () => props.inputRef as InputRef | undefined)
    const status = usePart(instance, 'status', 'div')
    return { ...control, end: () => [input({}, {}), status({}, {})].filter(Boolean) as VNode[] }
  },
}

const dropzoneLife: PartLife = (_instance, props) => {
  const key = useId()
  provide(ZoneKey, key)
  return {
    props: withProps(props, { partKey: () => key }),
    children: (slot) => slot && withState(slot),
  }
}

const triggerLife: PartLife = (_instance, props) => {
  const key = useId()
  const zone = inject(ZoneKey, undefined)
  return {
    props: withProps(props, { partKey: () => key, zone: () => zone }),
    children: (slot) => slot && withState(slot),
  }
}

const apiOf = (instance: Parameters<PartLife>[0]) => instance.api as unknown as FileUploadApi

/**
 * The List renders its Items for the files of the value, or with `rejected` of the rejections: a
 * function child (the `item` slot, or a default slot that declares a parameter) is called with
 * `(file, index)` for each, keyed by the file. Vue wraps the slot it hands to a part, so the arity
 * is read from the function the consumer passed.
 */
const listLife: PartLife<
  {},
  {
    default?: (slot: { state: FileUploadListState }) => VNode[]
    item?: (file: File, index: number) => VNode[]
  }
> = (instance, props) => {
  provide(ListKey, () => Boolean(props.rejected))
  const internal = getCurrentInstance()!
  const value = useState(instance, (state: { value: readonly File[] }) => state.value)
  const rejections = useState(
    instance,
    (state: { rejections: readonly { file: File }[] }) => state.rejections,
  )
  return {
    children: (slot) => {
      const raw = internal.vnode.children as { default?: (...args: unknown[]) => unknown } | null
      const rawSlot = raw && typeof raw === 'object' ? raw.default : undefined
      const template =
        (internal.slots as { item?: Function }).item ??
        (typeof rawSlot === 'function' && rawSlot.length > 0 ? slot : null)
      if (!template) return slot
      return () => {
        const files = props.rejected ? rejections.value.map((entry) => entry.file) : value.value
        return files.map((file, index) =>
          h(Fragment, { key: getFileUploadId(file) }, (template as Function)(file, index)),
        )
      }
    },
  }
}

const itemLife: PartLife = (_instance, props) => {
  const key = useId()
  const rejected = inject(ListKey, () => false)
  let last: FileUploadPartItem | undefined
  const item = computed(() => {
    const file = props.file as File
    const isRejected = rejected()
    if (!last || last.file !== file || last.rejected !== isRejected) {
      last = { key, file, rejected: isRejected }
    }
    return last
  })
  const bound = shallowRef(false)
  // The Item binds in its own `onMounted`, after the parts inside it have mounted.
  onMounted(() => {
    if (isHydrating()) void Promise.resolve().then(() => void (bound.value = true))
    else bound.value = true
  })
  provide(ItemKey, { item, bound })
  return {
    props: withProps(props, { partKey: () => key, rejected: () => rejected() }),
    children: (slot) => slot && withState(slot),
  }
}

const useItem = () => {
  const context = inject(ItemKey, undefined)
  if (!context) throw new Error(MISSING_ITEM)
  return context
}

/** A part placed in an Item: its own key and the Item's `item`. */
const itemPartLife =
  (
    extend?: (context: ItemContext, instance: Parameters<PartLife>[0]) => ReturnType<PartLife>,
  ): PartLife =>
  (instance, props) => {
    const context = useItem()
    const key = useId()
    const made = extend?.(context, instance) ?? {}
    return {
      ...made,
      props: withProps(made.props ?? props, {
        partKey: () => key,
        item: () => context.item.value,
      }),
    }
  }

const previewLife = itemPartLife((context, instance) => {
  let release: (() => void) | undefined
  let mounted = false
  const attach = () => {
    release?.()
    release = context.bound.value ? apiOf(instance).attachPreview(context.item.value) : undefined
  }
  onMounted(() => {
    mounted = true
    attach()
  })
  watch([() => context.bound.value, context.item], () => mounted && attach(), { flush: 'post' })
  onUnmounted(() => release?.())
})

const nameLife = itemPartLife((context) => ({
  children: (slot) => slot ?? (() => [createTextVNode(context.item.value.file.name)]),
}))

const localeOf = (view: { options: FileUploadOptions }) => view.options.formatLocale

const sizeLife = itemPartLife((context, instance) => {
  const locale = useSelect(instance, localeOf)
  return {
    children: (slot) => () => {
      const { file } = context.item.value
      const formatted = getFileUploadItemSize(
        { formatLocale: locale.value } as FileUploadOptions,
        file,
      )
      const content = slot ? (slot as unknown as Function)(formatted, file.size) : undefined
      return content ?? [createTextVNode(formatted)]
    },
  }
})

const errorLife = itemPartLife((context, instance) => {
  const errors = useSelect(
    instance,
    (view: { state: never; options: FileUploadOptions }) =>
      getFileUploadPartItemState(view.state, view.options, context.item.value).errors,
  )
  return {
    children: (slot) => () => {
      const content = slot ? (slot as unknown as Function)(errors.value) : undefined
      return content ?? [createTextVNode(getFileUploadErrorText(errors.value))]
    },
  }
})

/**
 * A button named by its text: the slot's text before it renders, and once mounted the element's
 * `textContent`, so the text of a component child counts too.
 */
const namedLife =
  (slot: string, withItem: boolean): PartLife =>
  (instance, props, attrs, element, expose) => {
    const rendered = shallowRef<string | null>(null)
    const read = () => void (rendered.value = element()?.textContent ?? '')
    onMounted(read)
    onUpdated(read)
    const base = labelledLife({ slot })(instance, props, attrs, element, expose)!
    const context = withItem ? useItem() : undefined
    const key = withItem ? useId() : undefined
    const own = new Proxy(base.props!, {
      get: (target, name, receiver) =>
        name === 'text' && rendered.value !== null
          ? rendered.value
          : name === 'partKey' && key !== undefined
            ? key
            : name === 'item' && context
              ? context.item.value
              : Reflect.get(target, name, receiver),
    })
    return {
      ...base,
      props: own,
      children: (content) => base.children!(content && withState(content)),
    }
  }

const parts = createParts(fileUploadPrimitive, fileUploadTags, root, {
  dropzone: dropzoneLife,
  trigger: triggerLife,
  list: listLife,
  item: itemLife,
  itemPreview: previewLife,
  itemName: nameLife,
  itemSize: sizeLife,
  itemError: errorLife,
  itemRemove: namedLife('itemRemove', true),
  clear: namedLife('clear', false),
})

/**
 * Groups the parts of a file upload and holds its files. Renders the visually hidden file input
 * that is both the picker and the form value, and the status region that announces changes.
 * Renders a `<div>` element.
 */
export const FileUploadRoot = parts.Root

/**
 * The area files are dropped on. A button that opens the picker, named by its content and the
 * Field label, unless it contains a Trigger or `openOnPress` is `false`: it is then a drop and
 * paste target only. Renders a `<div>` element.
 */
export const FileUploadDropzone = parts.Dropzone

/**
 * Opens the file picker. Inside a Dropzone it is the one control, and the Dropzone stays a drop
 * and paste target. Renders a `<button>` element.
 */
export const FileUploadTrigger = parts.Trigger

/**
 * The files of the value, or with `rejected` the files of the last attempt that were not added.
 * Its `item` slot, or a default slot passed as a function that declares a parameter, is called
 * with `(file, index)` for each file, keyed by the file. The element stays when the list is empty.
 * Renders a `<ul>` element.
 */
export const FileUploadList = parts.List

/** One file of a list. Renders an `<li>` element. */
export const FileUploadItem = parts.Item

/**
 * A thumbnail of an image file, from an object URL created after mount and revoked when the file
 * changes or the part unmounts. Renders nothing for a file that is not an image, or whose image
 * fails to load. Decorative by default. Renders an `<img>` element.
 */
export const FileUploadItemPreview = parts.ItemPreview

/** The file's name. Renders a `<span>` element. */
export const FileUploadItemName = parts.ItemName

/**
 * The file's size, in decimal units formatted with `locale` ("1.23 MB"). The default slot is
 * called with the formatted size and the size in bytes. Renders a `<span>` element.
 */
export const FileUploadItemSize = parts.ItemSize

/**
 * Why a rejected file was not added: its messages, which also describe the item's remove button.
 * The default slot is called with the file's errors. Renders nothing for a file without errors.
 * Renders a `<span>` element.
 */
export const FileUploadItemError = parts.ItemError

/**
 * Removes the item's file, or dismisses its rejection. Named "Remove report.pdf" unless it has
 * text of its own; focus moves to the next remove button after a press. Renders a `<button>`
 * element.
 */
export const FileUploadItemRemove = parts.ItemRemove

/** Removes every file and the rejections. Focus stays on it after a press. Renders a `<button>` element. */
export const FileUploadClear = parts.Clear

export const FileUpload: {
  Root: typeof FileUploadRoot
  Dropzone: typeof FileUploadDropzone
  Trigger: typeof FileUploadTrigger
  List: typeof FileUploadList
  Item: typeof FileUploadItem
  ItemPreview: typeof FileUploadItemPreview
  ItemName: typeof FileUploadItemName
  ItemSize: typeof FileUploadItemSize
  ItemError: typeof FileUploadItemError
  ItemRemove: typeof FileUploadItemRemove
  Clear: typeof FileUploadClear
} = {
  Root: FileUploadRoot,
  Dropzone: FileUploadDropzone,
  Trigger: FileUploadTrigger,
  List: FileUploadList,
  Item: FileUploadItem,
  ItemPreview: FileUploadItemPreview,
  ItemName: FileUploadItemName,
  ItemSize: FileUploadItemSize,
  ItemError: FileUploadItemError,
  ItemRemove: FileUploadItemRemove,
  Clear: FileUploadClear,
}
