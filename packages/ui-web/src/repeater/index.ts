import { getRepeaterLabels, getRepeaterLimitText } from '@hamur/ui-core'
import type { RepeaterRow } from '@hamur/ui-core'
import {
  getRepeaterInstructions,
  isRepeaterItemRemoved,
  repeaterPrimitive,
  repeaterTags,
  selectRepeaterRows,
} from '@hamur/ui-dom/repeater'
import type { RepeaterApi, RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import { afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { FIELDSET, contextOf, followContext, provide } from '../internals/form'
import { authorLabels } from '../internals/labels'
import { ownParts } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, moveBefore } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { templateIn } from '../internals/template'
import { fallbackText } from '../internals/text'

const ROOT = `${ELEMENT_PREFIX}-repeater`
const ITEM = `${ROOT}-item`

type ItemElement = HTMLElement & { value?: unknown }
type FieldsetValue = { disabled?: boolean; legendId?: string }

const valueOfItem = (item: Element) =>
  (item as ItemElement).value ?? item.getAttribute('value') ?? undefined

const readers = new WeakMap<Element, Set<() => void>>()

const own = ownParts('repeater', [], ['instructions', 'at-min', 'at-max', 'status'])

const fieldsetOf = (host: Element) => contextOf(host, FIELDSET)?.value as FieldsetValue | undefined

const root: PartHooks = {
  options: (host) => ({
    direction: isRtl(host) ? 'rtl' : 'ltr',
    parentDisabled: Boolean(fieldsetOf(host)?.disabled),
  }),
  bind(element, instance, part) {
    const stopOwn = own.bind!(element, instance, part)
    const api = instance.api as unknown as RepeaterApi
    // A microtask later than the List, which renders the rows from the same change.
    const afterRender = () =>
      queueMicrotask(() => {
        if (!instance.destroyed && part.host.isConnected) api.afterRender()
      })
    const stop = afterCommit(part.host, instance, afterRender)
    queueMicrotask(afterRender)
    const unfollow = followContext(part.host, FIELDSET, part.refresh)
    return () => {
      stop()
      unfollow()
      stopOwn?.()
    }
  },
}

function nameFields(node: Element, owner: Element | null, row: RepeaterRow) {
  for (const field of node.querySelectorAll('[data-field]')) {
    if (field.parentElement?.closest(ROOT) !== owner) continue
    const name = row.name(field.getAttribute('data-field') || undefined)
    if (name === undefined) field.removeAttribute('name')
    else if (field.getAttribute('name') !== name) field.setAttribute('name', name)
  }
}

/**
 * A List with a `<template>` renders a copy of its Item for each row, kept by the row's key; its
 * elements with `data-field` are named after the row, and `rowrender` gives the author the row.
 * Without one, the Items are the author's markup.
 */
const list: PartHooks = {
  bind(element, instance, { host }) {
    const template = templateIn(element)
    if (!template) return undefined
    const copies = new Map<RepeaterRow['key'], ItemElement>()
    const rendered = new WeakMap<Element, RepeaterRow>()
    let server: ItemElement[] | undefined = [...element.children].filter(
      (child): child is ItemElement => child.localName === ITEM,
    )
    let queued = false
    const render = () => {
      queued = false
      if (instance.destroyed || !host.isConnected) return
      const rows = selectRepeaterRows(
        instance.state as unknown as RepeaterView,
        instance.options as unknown as RepeaterOptions,
      )
      if (server) {
        if (server.length === rows.length) {
          rows.forEach((row, index) => copies.set(row.key, server![index]))
        } else {
          for (const node of server) node.remove()
        }
        server = undefined
      }
      const kept = new Set(rows.map((row) => row.key))
      for (const [key, node] of copies) {
        if (kept.has(key)) continue
        node.remove()
        copies.delete(key)
      }
      const owner = host.closest(ROOT)
      let previous: Element = template
      for (const row of rows) {
        let node = copies.get(row.key)
        const added = !node
        if (!node) {
          node = element.ownerDocument.importNode(template.content, true)
            .firstElementChild as ItemElement
          copies.set(row.key, node)
        }
        const changed = node.value !== row.item
        if (changed) node.value = row.item
        if (added) nameFields(node, owner, row)
        if (previous.nextElementSibling !== node) {
          moveBefore(element, node, previous.nextSibling)
        }
        previous = node
        nameFields(node, owner, row)
        if (changed) for (const read of readers.get(node) ?? []) read()
        if (rendered.get(node) !== row) {
          rendered.set(node, row)
          host.dispatchEvent(
            new CustomEvent('rowrender', { detail: { row, element: node }, bubbles: true }),
          )
        }
      }
    }
    const stop = instance.watch((tracker) => {
      const { state, options } = instance.view(tracker) as unknown as {
        state: RepeaterView
        options: RepeaterOptions
      }
      void [state.value, state.removal, options.name, options.getItemKey]
      if (queued) return
      queued = true
      queueMicrotask(render)
    })
    return () => {
      stop()
      for (const node of copies.values()) node.remove()
    }
  },
}

/** An Item: its key and value, and the disabled Fieldset it is for the fields of a removed row. */
const item: PartHooks = {
  options: (host) => ({ key: keyOf(host), value: valueOfItem(host) }),
  bind(_, instance, { host, refresh }) {
    const listeners = new Set<() => void>()
    const removed = (view: { state: unknown; options: unknown }) =>
      isRepeaterItemRemoved(
        view.state as RepeaterView,
        view.options as RepeaterOptions,
        valueOfItem(host),
      )
    const notify = () => {
      for (const listener of listeners) listener()
    }
    let last = removed(instance)
    const stop = instance.watch((tracker) => {
      const next = removed(instance.view(tracker))
      if (next === last) return
      last = next
      notify()
    })
    const cleanups = [
      stop,
      provide(host, FIELDSET, {
        get value() {
          const parent = fieldsetOf(host)
          return { ...parent, disabled: removed(instance) || Boolean(parent?.disabled) }
        },
        subscribe: (listener: () => void) => {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
      }),
      followContext(host, FIELDSET, notify),
    ]
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    return () => {
      observer.disconnect()
      for (const cleanup of cleanups) cleanup()
    }
  },
}

/** A Remove, Handle or MoveButton: its key, the Item around it, and the author's name for it. */
const inItem: PartHooks = {
  options(host) {
    const item = host.parentElement?.closest(ITEM)
    return {
      key: keyOf(host),
      inItem: Boolean(item),
      item: item ? valueOfItem(item) : undefined,
      ...authorLabels(host.firstElementChild ?? host),
    }
  },
  bind(_, __, { host, refresh }) {
    const item = host.parentElement?.closest(ITEM)
    if (!item) return undefined
    let set = readers.get(item)
    if (!set) readers.set(item, (set = new Set()))
    set.add(refresh)
    const observer = new MutationObserver(refresh)
    observer.observe(item, { attributes: true, attributeFilter: ['value'] })
    return () => {
      set.delete(refresh)
      observer.disconnect()
    }
  },
}

const moveButton: PartHooks = {
  options: (host) => ({
    ...inItem.options!(host),
    to: (host as unknown as { to?: unknown }).to ?? host.getAttribute('to') ?? undefined,
  }),
  bind(element, instance, part) {
    const stop = inItem.bind!(element, instance, part)
    const observer = new MutationObserver(part.refresh)
    observer.observe(part.host, { attributes: true, attributeFilter: ['to'] })
    return () => {
      observer.disconnect()
      stop?.()
    }
  },
}

const limitText = (kind: 'atMin' | 'atMax') =>
  fallbackText(({ options }) => {
    const own = options as RepeaterOptions
    return getRepeaterLimitText(kind, getRepeaterLabels(own.labels), own) || null
  })

const parts: Elements<typeof repeaterPrimitive, typeof repeaterTags> = defineParts(
  repeaterPrimitive,
  repeaterTags,
  {
    parts: {
      root,
      list,
      item,
      remove: inItem,
      handle: inItem,
      moveButton,
      instructions: fallbackText(
        ({ options }) => getRepeaterInstructions(options as RepeaterOptions) || null,
      ),
      atMin: limitText('atMin'),
      atMax: limitText('atMax'),
    },
  },
)

/**
 * The rows of a form that the user adds, removes and moves: `<hamur-repeater>` around a
 * `<hamur-repeater-list>` with a `<template>` of one `<hamur-repeater-item>`, an Add and an Undo.
 */
export const Repeater = {
  Root: parts.Root,
  List: parts.List,
  Item: parts.Item,
  Add: parts.Add,
  Remove: parts.Remove,
  Handle: parts.Handle,
  MoveButton: parts.MoveButton,
  Undo: parts.Undo,
}
