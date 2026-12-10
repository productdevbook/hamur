import {
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { getFileUploadErrorText } from '@hamur/ui-core'
import {
  FileUploadFieldLink,
  fileUploadPrimitive,
  getFileUploadItemSize,
  getFileUploadListFiles,
  getFileUploadPartItemState,
} from '@hamur/ui-dom/file-upload'
import type {
  FileUploadApi,
  FileUploadOptions,
  FileUploadPartItem,
  FileUploadView,
} from '@hamur/ui-dom/file-upload'
import { useContent } from '../internals/content'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { newKey } from '../internals/ids'
import { injectLabelable } from '../internals/labelable'
import { useLabelableId } from '../internals/labelableHooks'
import { MergedRefs } from '../internals/mergedRefs'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectFormatLocale } from '../internals/ssr'
import { FILE_UPLOAD_DROPZONE, FILE_UPLOAD_ITEM, FILE_UPLOAD_LIST } from './context'
import type {
  FileUploadDropzoneContextValue,
  FileUploadItemContextValue,
  FileUploadListContextValue,
} from './context'
import { useOwnContent, useTextContent } from './shared'

interface Owner {
  [member: string]: any
}

export const toMinSize = (value: unknown) =>
  value == null || value === '' ? 0 : numberAttribute(value)

export const toAlt = (value: string | undefined) => value ?? ''

const apiOf = (root: Root) => instanceOf(root).api as unknown as FileUploadApi

/** Whether the files cannot change (disabled or read-only), and whether the controls stay focusable. */
function injectLock(root: Root) {
  const lock = injectModel(root, (state: FileUploadView, options: FileUploadOptions) => {
    const disabled = Boolean(state.field.disabled || options.disabled)
    return { disabled, readOnly: options.readOnly }
  })
  return {
    locked: () => lock().value.disabled || lock().value.readOnly,
    focusable: () => lock().value.readOnly && !lock().value.disabled,
  }
}

/** Stops the consumer's press and key listeners while nothing can change the files. */
function injectControlGuard(host: HTMLElement, root: Root, active: () => boolean = () => true) {
  const { locked, focusable } = injectLock(root)
  useDisabledGuard(host, () => active() && locked(), focusable)
}

const hostOf = () => inject<ElementRef<HTMLElement>>(ElementRef).nativeElement

const tails = new WeakMap<HTMLElement, () => void>()

/**
 * The Root's Field side (`FileUploadFieldLink`), the file input the Field validates and the
 * status region, rendered after its content, and the options the template does not give.
 */
export function injectFileUploadRoot(owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const host = hostOf()
  const own = plain(injectFieldContext())
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = plain(labelable)
  const id = useLabelableId({ id: () => owner.id() })
  const value = injectModel(root, (state: FileUploadView) => state.value)
  const input = computed(() => ({
    id: id(),
    field: own,
    form,
    labelable: scope,
    scope: undefined,
  }))
  const link = lazy(() => new FileUploadFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input() as never)
    untracked(() => root.revision.update((count) => count + 1))
  })
  afterRenderEffect(() => {
    const next = input()
    void value()
    link().sync(next as never)
  })

  const file = injectSlotElement<HTMLInputElement>(root, 'input', 'input')
  const status = injectSlotElement(root, 'status', 'div')
  own.validation.inputRef.current = file.element
  const mergedRef = new MergedRefs<HTMLInputElement>()
  effect(() => {
    const attach = mergedRef.resolve([owner.inputRef()])
    untracked(() => attach(file.element))
  })
  inject(DestroyRef).onDestroy(() => {
    mergedRef.resolve([untracked(owner.inputRef)])(null)
    if (own.validation.inputRef.current === file.element) own.validation.inputRef.current = null
  })
  tails.set(host, () => {
    host.appendChild(file.element)
    host.appendChild(status.element)
  })

  const optimistic = injectOptimistic(root, owner, 'value')
  const formatLocale = injectFormatLocale(() => owner.locale())
  return {
    root,
    ownField: true,
    options: () => ({
      ...optimistic(),
      formatLocale: formatLocale(),
      validate: owner.validate(),
      onFileReject: (rejections: unknown, details: unknown) =>
        owner.fileReject.emit({ rejections, details }),
    }),
  }
}

/** Appends the file input and the status region to the Root's content. */
export const appendFileUploadInputs = (host: HTMLElement) => tails.get(host)!()

export const provideFileUploadDropzone: Provider = {
  provide: FILE_UPLOAD_DROPZONE,
  useFactory: (): FileUploadDropzoneContextValue => ({ key: newKey() }),
}

/** The Dropzone is a button while it opens the picker and holds no Trigger: its press is guarded then. */
export function injectFileUploadDropzone(owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const { key } = inject(FILE_UPLOAD_DROPZONE)
  const button = injectModel(
    root,
    (state: FileUploadView) => (owner.openOnPress() ?? true) && !((state.triggers[key] ?? 0) > 0),
  )
  injectControlGuard(hostOf(), root, () => button().value)
  return { props: () => ({ key }) }
}

/** A Trigger is placed in a Dropzone by the key the Dropzone provides. */
export function injectFileUploadTrigger(_owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const zone = inject(FILE_UPLOAD_DROPZONE, { optional: true })
  const key = newKey()
  injectControlGuard(hostOf(), root)
  return { props: () => ({ key, zone: zone?.key }) }
}

export const provideFileUploadList: Provider = {
  provide: FILE_UPLOAD_LIST,
  useFactory: () => ({}) as FileUploadListContextValue,
}

/** The files of the list, which a template renders an Item for each of. */
export function injectFileUploadFiles(owner: Owner): Signal<readonly File[]> {
  const root = injectRoot(fileUploadPrimitive)
  const files = injectModel(root, (state: FileUploadView) =>
    getFileUploadListFiles(state, owner.rejected()),
  )
  const list = computed(() => files().value)
  Object.assign(inject(FILE_UPLOAD_LIST), { rejected: owner.rejected, files: list })
  return list
}

const sameItem = (a: FileUploadPartItem, b: FileUploadPartItem) =>
  a.key === b.key && a.file === b.file && a.rejected === b.rejected

export const provideFileUploadItem: Provider = {
  provide: FILE_UPLOAD_ITEM,
  useFactory: () => ({}) as FileUploadItemContextValue,
}

/** An Item: a part of its own key that gives the parts inside it their `FileUploadPartItem`. */
export function injectFileUploadItem(owner: Owner): PartHooks {
  injectRoot(fileUploadPrimitive)
  const key = newKey()
  const list = inject(FILE_UPLOAD_LIST, { optional: true })
  const item = computed(
    (): FileUploadPartItem => ({
      key,
      file: owner.file(),
      rejected: list?.rejected() ?? false,
    }),
    { equal: sameItem },
  )
  inject(FILE_UPLOAD_ITEM).item = item
  return { props: () => ({ key, file: item().file, rejected: item().rejected }) }
}

/** A part placed in an Item: its own key and the Item around it. */
function injectItemPart() {
  injectRoot(fileUploadPrimitive)
  const holder = inject(FILE_UPLOAD_ITEM, { optional: true })
  if (!holder) {
    throw new Error(
      'Base UI: FileUploadItemContext is missing. FileUpload item parts must be placed within <FileUpload.Item>.',
    )
  }
  const key = newKey()
  return { item: () => holder.item(), props: () => ({ key, item: holder.item() }) }
}

/** The preview's object URL is made after each render with a new file, and revoked with the part. */
export function injectFileUploadItemPreview(_owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const part = injectItemPart()
  afterRenderEffect({
    read: (onCleanup) => {
      const item = part.item()
      untracked(() => {
        onCleanup(apiOf(root).attachPreview(item))
      })
    },
  })
  return { props: part.props }
}

/** The file's name, unless the template gave the host content. */
export function injectFileUploadItemName(_owner: Owner): PartHooks {
  const part = injectItemPart()
  const own = useOwnContent(hostOf())
  useContent(
    hostOf(),
    () => part.item().file.name,
    () => !own(),
  )
  return { props: part.props }
}

/** The file's size formatted with the Root's locale, or what the `children` function returns. */
export function injectFileUploadItemSize(owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const part = injectItemPart()
  const host = hostOf()
  const own = useOwnContent(host)
  const locale = injectModel(root, (_: unknown, options: FileUploadOptions) => options.formatLocale)
  useContent(
    host,
    () => {
      const { file } = part.item()
      const formatted = getFileUploadItemSize({ formatLocale: locale().value } as never, file)
      const children = owner.children()
      return typeof children === 'function' ? children(formatted, file.size) : formatted
    },
    () => typeof owner.children() === 'function' || !own(),
  )
  return { props: part.props }
}

/** The messages of the item's errors, or what the `children` function returns. */
export function injectFileUploadItemError(owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const part = injectItemPart()
  const host = hostOf()
  const own = useOwnContent(host)
  const errors = injectModel(
    root,
    (state: FileUploadView, options: FileUploadOptions) =>
      getFileUploadPartItemState(state, options, part.item()).errors,
  )
  useContent(
    host,
    () => {
      const children = owner.children()
      return typeof children === 'function'
        ? children(errors().value)
        : getFileUploadErrorText(errors().value)
    },
    () => typeof owner.children() === 'function' || !own(),
  )
  return { props: part.props }
}

/** A button named by its text, else by the label the template wrote or the part's own. */
function injectNamedButton() {
  const text = useTextContent(hostOf())
  return (authored: Record<string, string> = {}) => ({
    text: text(),
    'aria-label': authored['aria-label'],
    'aria-labelledby': authored['aria-labelledby'],
  })
}

export function injectFileUploadItemRemove(_owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const part = injectItemPart()
  const named = injectNamedButton()
  injectControlGuard(hostOf(), root)
  return { props: (authored) => ({ ...part.props(), ...named(authored) }) }
}

export function injectFileUploadClear(owner: Owner): PartHooks {
  const root = injectRoot(fileUploadPrimitive)
  const named = injectNamedButton()
  const empty = injectModel(
    root,
    (state: FileUploadView, options: FileUploadOptions) =>
      Boolean(state.field.disabled || options.disabled || options.readOnly) ||
      (state.value.length === 0 && state.rejections.length === 0),
  )
  useDisabledGuard(
    hostOf(),
    () => empty().value,
    () => owner.focusableWhenDisabled(),
  )
  return { props: (authored) => named(authored) }
}
