import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  TransferListFieldLink,
  transferListListPrimitive,
  transferListListTags,
  transferListPrimitive,
  transferListShownOf,
  transferListTags,
} from '@hamur/ui-dom/transfer-list-primitive'
import type {
  TransferListApi,
  TransferListListFlags,
  TransferListListView,
  TransferListOptions,
} from '@hamur/ui-dom/transfer-list-primitive'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { afterCommit } from '../internals/commit'
import { instanceOf, keyOf, provideInstance } from '../internals/composite'
import { changeEvents } from '../internals/events'
import { groupRoot, isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { indicatorHooks, itemHooks, multipleEntries } from '../internals/list'
import { listForm } from '../internals/list-form'
import { ownParts } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { textControl } from '../internals/text'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-transfer-list`
const LIST = `${ROOT}-list`
const ITEM = `${ROOT}-item`
const SIDES = `${ROOT}-source,${ROOT}-target`

const valueOf = (view: { state: unknown }) => (view.state as { value: readonly unknown[] }).value

/** The side a part is in, and the ids its side's List, Empty and Label take. */
function sideOf(host: Element) {
  const element = host.parentElement?.closest(SIDES)
  if (!element) return undefined
  const key = keyOf(element)
  return {
    side: element.localName === `${ROOT}-target` ? ('target' as const) : ('source' as const),
    listId: `${key}-list`,
    emptyId: `${key}-empty`,
    labelId: `${key}-label`,
  }
}

const group = groupRoot(TransferListFieldLink, { legend: true, scoped: false, groupField: true })
const status = ownParts('transfer-list', [], ['status'])

/** The Root: its Field's control through its link, the instance its Lists read, its status region last. */
const root: PartHooks = {
  ...group,
  options: (host) => ({
    direction: isRtl(host) ? 'rtl' : 'ltr',
    hasValueChangeHandler: true,
  }),
  bind(element, instance, part) {
    const stopGroup = group.bind!(element, instance, part)
    const stopStatus = status.bind!(element, instance, part)
    const unprovide = provideInstance(part.host, instance)
    const sync = () => (instance.api as unknown as TransferListApi).sync()
    const stop = afterCommit(part.host, instance, sync)
    queueMicrotask(() => {
      if (!instance.destroyed && part.host.isConnected) sync()
    })
    return () => {
      stop()
      unprovide()
      stopStatus?.()
      stopGroup?.()
    }
  },
}

const keyed: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

/** A Label takes its side's label id unless the author wrote one. */
const label: PartHooks = {
  options(host) {
    const side = sideOf(host)
    if (side && !host.id) host.id = side.labelId
    return { key: keyOf(host), side: side?.side }
  },
}

type ElementClass = { new (): HTMLElement; prototype: HTMLElement }

const parts: Elements<typeof transferListPrimitive, typeof transferListTags> = defineParts(
  transferListPrimitive,
  transferListTags,
  {
    formAssociated: true,
    form: listForm({
      main: 'input',
      write(view, input) {
        const options = view.options as TransferListOptions
        const { name, value, required } = getListboxHiddenInputs({
          value: valueOf(view),
          multiple: true,
          name: options.name,
          id: undefined,
          required: options.required,
          itemToStringValue: options.itemToStringValue,
        }).input
        const set = (key: string, next: string | undefined) =>
          next === undefined ? input.removeAttribute(key) : input.setAttribute(key, next)
        set('name', name)
        set('form', options.form)
        input.value = value
        input.required = required
        input.disabled = options.disabled
        input.readOnly = options.readOnly
      },
      entries: (instance) =>
        multipleEntries(instance, valueOf, (own) => (own.options as TransferListOptions).name),
    }),
    parts: {
      root,
      source: keyed,
      target: keyed,
      label,
      filter: {
        ...textControl,
        options(host) {
          const side = sideOf(host)
          return {
            key: keyOf(host),
            side: side?.side,
            listId: side?.listId,
            ...changeEvents(host, ['value']),
          }
        },
      },
      empty: {
        options(host) {
          const side = sideOf(host)
          return { key: keyOf(host), side: side?.side, emptyId: side?.emptyId }
        },
      },
      action: {
        options(host) {
          const labels = authorLabels(host.firstElementChild ?? host)
          return { key: keyOf(host), ...labels }
        },
      },
    },
  },
)

const itemIn = (node: Element) =>
  (node.localName === ITEM ? node : node.querySelector(ITEM)) as (Element & Props) | null

interface Copy {
  node: Element
  item: Props | null
}

/**
 * A List renders a copy of its `<template>` per item its side shows, in their order, and gives
 * every `<hamur-transfer-list-item>` in a copy the item as its `value`.
 */
function drawItems(host: HTMLElement, instance: AnyInstance) {
  const copies = new Map<unknown, Copy>()
  let shown: readonly unknown[] = []
  // A copy the server rendered (its Item's `value` attribute the item's text) is kept, not drawn again.
  const adopted = (value: unknown) =>
    [...host.children].find(
      (child) =>
        child.localName !== 'template' &&
        ![...copies.values()].some((copy) => copy.node === child) &&
        itemIn(child)?.getAttribute('value') === String(value),
    )
  const draw = () => {
    const template = [...host.children].find(
      (child): child is HTMLTemplateElement => child.localName === 'template',
    )
    if (!template) return
    const used = new Set<unknown>()
    let at: Node = template
    for (const value of shown) {
      used.add(value)
      let copy = copies.get(value)
      if (!copy) {
        const first = template.content.firstElementChild
        if (!first) return
        const node = adopted(value) ?? host.ownerDocument.importNode(first, true)
        const item = itemIn(node)
        if (item) item.value = value
        copy = { node, item }
        copies.set(value, copy)
      }
      if (at.nextSibling !== copy.node) host.insertBefore(copy.node, at.nextSibling)
      at = copy.node
    }
    for (const [value, copy] of copies) {
      if (used.has(value)) continue
      copy.node.remove()
      copies.delete(value)
    }
  }
  let queued = false
  const stop = instance.watch((tracker) => {
    const view = instance.view(tracker)
    shown = transferListShownOf(
      view.state as TransferListListView,
      view.options as TransferListListFlags,
    )
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (!instance.destroyed) draw()
    })
  })
  return () => {
    stop()
    for (const copy of copies.values()) copy.node.remove()
  }
}

const labelOfItem = (instance: AnyInstance, value: unknown) => {
  const root = (instance.options as TransferListListFlags).root
  const toLabel = (root?.options as TransferListOptions | undefined)?.itemToStringLabel
  return toLabel ? toLabel(value) : String(value)
}

const lists: Elements<typeof transferListListPrimitive, typeof transferListListTags> = defineParts(
  transferListListPrimitive,
  transferListListTags,
  {
    names: { root: LIST, parts: ROOT },
    parts: {
      // Its Root's instance and its side's ids, and `onSelectionChange` as a `selectionchange` event too.
      root: {
        options(host) {
          const side = sideOf(host)
          return {
            root: instanceOf(host, 'transfer-list'),
            side: side?.side ?? 'source',
            listId: side?.listId,
            emptyId: side?.emptyId,
            hasSelectionChangeHandler: true,
            ...changeEvents(host, ['highlight']),
          }
        },
        bind: (_, instance, { host }) => drawItems(host, instance),
      },
      item: itemHooks,
      itemText: {
        bind(element, instance, { host }) {
          const node = element.ownerDocument.createTextNode('')
          const item = host.closest(ITEM) as Props | null
          const place = () => {
            node.data = item ? labelOfItem(instance, item.value) : ''
            if ([...element.childNodes].some((child) => child !== node)) node.remove()
            else if (node.parentNode !== element) element.append(node)
          }
          place()
          const observer = new MutationObserver(place)
          observer.observe(element, { childList: true })
          return () => {
            observer.disconnect()
            node.remove()
          }
        },
      },
      itemIndicator: indicatorHooks(ITEM),
    },
  },
)

/**
 * Moves items between two lists, the source and the chosen (target) items:
 * `<hamur-transfer-list>` with its `items`, a `<hamur-transfer-list-source>` and a
 * `<hamur-transfer-list-target>`, each with its Label, Filter, List and Empty, and the Actions
 * between them. A List renders its `<template>` once per item its side shows. Form-associated: the
 * form gets one entry per chosen item under its `name`.
 */
export const TransferList: Record<
  | 'Root'
  | 'Source'
  | 'Target'
  | 'Label'
  | 'Filter'
  | 'List'
  | 'Item'
  | 'ItemText'
  | 'ItemIndicator'
  | 'Empty'
  | 'Action',
  ElementClass
> = {
  Root: parts.Root,
  Source: parts.Source,
  Target: parts.Target,
  Label: parts.Label,
  Filter: parts.Filter,
  List: lists.Root,
  Item: lists.Item,
  ItemText: lists.ItemText,
  ItemIndicator: lists.ItemIndicator,
  Empty: parts.Empty,
  Action: parts.Action,
}
