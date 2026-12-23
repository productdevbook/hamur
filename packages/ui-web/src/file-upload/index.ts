import { getFileUploadErrorText, getFileUploadId } from '@hamur/ui-core'
import {
  FileUploadFieldLink,
  fileUploadPrimitive,
  fileUploadTags,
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
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { groupRoot } from '../internals/field'
import { listForm } from '../internals/list-form'
import { namedByText } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { attach, defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

export type { FileUploadActions } from '@hamur/ui-dom/file-upload'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-file-upload`
const INPUT = `${ROOT}-input`
const LIST = `${ROOT}-list`
const ITEM = `${ROOT}-item`
const DROPZONE = `${ROOT}-dropzone`

/** The files under the name, while the root is enabled. */
function entries(instance: AnyInstance) {
  const state = instance.state as FileUploadView
  const options = instance.options as FileUploadOptions
  const name = state.field.name ?? options.name
  if (!name || options.disabled || state.field.disabled) return []
  return state.value.map((file) => [name, file] as const)
}

/**
 * The file input the Root holds, in the document so the picker opens from it, with no name: the
 * form gets the files from the Root, and the Field validates the input.
 */
class FileUploadForm extends listForm({ main: 'input', entries }) {
  protected override also(cleanups: (() => void)[]) {
    const doc = this.element.ownerDocument
    let wrapper = [...this.element.children].find((child) => child.localName === INPUT)
    if (!wrapper) {
      const made = doc.createElement(INPUT)
      made.append(doc.createElement('input'))
      this.element.append(made)
      cleanups.push(() => made.remove())
      wrapper = made
    }
    this.inputs.set('input', wrapper.firstElementChild as HTMLInputElement)
    super.also(cleanups)
    cleanups.push(
      this.instance.watch((tracker) => {
        const { state, options } = this.instance.view(tracker)
        void [(state as FileUploadView).value, (state as FileUploadView).field]
        void [(options as FileUploadOptions).name, (options as FileUploadOptions).disabled]
        queueMicrotask(() => this.syncForm())
      }),
    )
  }
}

const group = groupRoot(FileUploadFieldLink, { scoped: false, labelableId: true, groupField: true })

const items = new WeakMap<Element, FileUploadPartItem>()

/** The Item around a part, as its `item`: its key, its `file` and whether its List is `rejected`. */
function itemOf(host: Element): FileUploadPartItem | undefined {
  const element = host.closest(ITEM)
  const file = (element as Props | null)?.file as File | undefined
  if (!element || !file) return undefined
  const rejected = Boolean(element.closest(LIST)?.hasAttribute('rejected'))
  const last = items.get(element)
  if (last && last.file === file && last.rejected === rejected) return last
  const next = { key: keyOf(element), file, rejected }
  items.set(element, next)
  return next
}

const itemPart = (extra: PartHooks = {}): PartHooks => ({
  ...extra,
  options: (host) => ({ key: keyOf(host), item: itemOf(host), ...extra.options?.(host) }),
})

type Text = (
  view: { state: FileUploadView; options: FileUploadOptions },
  item: FileUploadPartItem,
) => string
const itemText = (text: Text) =>
  itemPart(
    fallbackText((view, host) => {
      const item = itemOf(host)
      return item ? text(view as never, item) : null
    }),
  )

/** A button named by its text, which it reads again when the text changes. */
const namedByLiveText: PartHooks = {
  ...namedByText,
  bind(_element, _instance, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { childList: true, characterData: true, subtree: true })
    return () => observer.disconnect()
  },
}

const parts: Elements<typeof fileUploadPrimitive, typeof fileUploadTags> = defineParts(
  fileUploadPrimitive,
  fileUploadTags,
  {
    form: FileUploadForm,
    formAssociated: true,
    parts: {
      // The Root is its Field's control through its link; its status region is its last child.
      root: {
        ...group,
        options: (host) => ({ formatLocale: (host as Props).locale }),
        bind(element, instance, part) {
          const stop = group.bind!(element, instance, part)
          const unstatus = addStatus(part.host, `${ROOT}-status`, 'append')
          return () => {
            unstatus()
            stop?.()
          }
        },
      },
      dropzone: { options: (host) => ({ key: keyOf(host) }) },
      // A Trigger inside a Dropzone opens the picker for it.
      trigger: {
        options(host) {
          const zone = host.parentElement?.closest(DROPZONE)
          return { key: keyOf(host), zone: zone ? keyOf(zone) : undefined }
        },
      },
      input: { attrs: (attrs) => ({ ...attrs, name: undefined }) },
      // An Item of the List's `<template>` for each file, as a framework's list renders each one.
      list: {
        bind(element, instance, { host }) {
          const template = host.querySelector(':scope > template') as HTMLTemplateElement | null
          if (!template) return undefined
          const clones = new Map<string, Element[]>()
          const stop = instance.watch((tracker) => {
            const state = instance.view(tracker).state as FileUploadView
            const files = getFileUploadListFiles(state, host.hasAttribute('rejected'))
            const ids = new Set(files.map(getFileUploadId))
            for (const [id, nodes] of clones)
              if (!ids.has(id)) {
                for (const node of nodes) node.remove()
                clones.delete(id)
              }
            let previous: Element = template
            for (const file of files) {
              const id = getFileUploadId(file)
              let nodes = clones.get(id)
              if (!nodes) {
                const content = element.ownerDocument.importNode(template.content, true)
                nodes = [...content.children]
                for (const node of nodes)
                  for (const item of [node, ...node.querySelectorAll(ITEM)])
                    if (item.localName === ITEM) (item as Props).file = file
                clones.set(id, nodes)
              }
              for (const node of nodes) {
                if (previous.nextElementSibling !== node) previous.after(node)
                previous = node
              }
            }
          })
          return () => {
            stop()
            for (const nodes of clones.values()) for (const node of nodes) node.remove()
          }
        },
      },
      item: {
        options: (host) => ({
          key: keyOf(host),
          rejected: Boolean(host.closest(LIST)?.hasAttribute('rejected')),
        }),
      },
      // The preview's object URL is made once its Item is bound.
      itemPreview: itemPart({
        bind(_element, instance, { host }) {
          const item = itemOf(host)
          if (!item) return undefined
          attach(host.closest(ITEM)!)
          return (instance.api as unknown as FileUploadApi).attachPreview(item)
        },
      }),
      itemName: itemText((_, item) => item.file.name),
      itemSize: itemText(({ options }, item) => getFileUploadItemSize(options, item.file)),
      itemError: itemText(({ state, options }, item) =>
        getFileUploadErrorText(getFileUploadPartItemState(state, options, item).errors),
      ),
      itemRemove: itemPart(namedByLiveText),
      clear: namedByLiveText,
    },
  },
)

/**
 * A field for files, picked, dropped or pasted: `<hamur-file-upload>` around its Dropzones,
 * Triggers and Lists, each List rendering its `<template>` for each file. Form-associated: the form
 * gets the files under its `name`.
 */
export const FileUpload: Pick<
  Elements<typeof fileUploadPrimitive, typeof fileUploadTags>,
  | 'Root'
  | 'Dropzone'
  | 'Trigger'
  | 'List'
  | 'Item'
  | 'ItemPreview'
  | 'ItemName'
  | 'ItemSize'
  | 'ItemError'
  | 'ItemRemove'
  | 'Clear'
> = {
  Root: parts.Root,
  Dropzone: parts.Dropzone,
  Trigger: parts.Trigger,
  List: parts.List,
  Item: parts.Item,
  ItemPreview: parts.ItemPreview,
  ItemName: parts.ItemName,
  ItemSize: parts.ItemSize,
  ItemError: parts.ItemError,
  ItemRemove: parts.ItemRemove,
  Clear: parts.Clear,
}
