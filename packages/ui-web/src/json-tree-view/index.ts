import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import { TreeNameCheck } from '@hamur/ui-dom'
import {
  checkJsonTreeViewParts,
  jsonTreeViewPrimitive,
  jsonTreeViewTags,
} from '@hamur/ui-dom/json-tree-view'
import { getTreeRowInfo } from '@hamur/ui-dom/tree'
import type { TreeApi, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import type { JsonTreeViewApi, JsonTreeViewTextPiece } from '@hamur/ui-dom/json-tree-view'
import { addStatus } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { named } from '../internals/list'
import { changeEvents } from '../internals/own-parts'
import { followSelect, joinHooks } from '../internals/picker'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { attach, defineParts, hasChildren, instanceOf, wrote } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { partsIn, renderEach, templateIn } from '../internals/template'
import type { Each } from '../internals/template'
import {
  closestRoot,
  defineTreeGroup,
  itemAround,
  rowOf,
  treeItemHooks,
  treePartHooks,
} from '../internals/tree'
import type { ItemValue } from '../internals/tree'
import '../virtualizer'

export {
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '@hamur/ui-core'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-json-tree-view`
const ITEM = `${ROOT}-item`
const GROUP = `${ROOT}-group`
const EMPTY = `${ROOT}-empty`
const STATUS = `${ROOT}-status`
const VIRTUALIZER = `${ELEMENT_PREFIX}-virtualizer`
const DESCRIPTIONS = `${ROOT}-descriptions`

const api = (instance: AnyInstance) => instance.api as unknown as JsonTreeViewApi
const nodeValue: ItemValue = (item) =>
  ((item as Props).node as JsonTreeViewNode | undefined)?.id ?? null
const nodeOf = (instance: AnyInstance, host: Element) => {
  const item = itemAround(host, ITEM)
  return item ? api(instance).getNode(rowOf(item, ITEM, nodeValue).value) : undefined
}

/** The documented row: the toggle, the key, the value and the count, then the members. */
const ROW = `<${ITEM}><${ITEM}-content><${ITEM}-toggle></${ITEM}-toggle><${ROOT}-key></${ROOT}-key> <${ROOT}-value></${ROOT}-value> <${ROOT}-count></${ROOT}-count></${ITEM}-content><${GROUP}></${GROUP}></${ITEM}>`

const markup = (document: Document) => {
  const template = document.createElement('template')
  template.innerHTML = ROW
  return template.content
}

type View = { state: unknown; options: unknown }

/** A node built again for the same member, with nothing its parts show changed. */
const sameNode = (before: JsonTreeViewNode | undefined, node: JsonTreeViewNode) =>
  before !== undefined &&
  before.id === node.id &&
  before.type === node.type &&
  before.key === node.key &&
  before.count === node.count &&
  before.text === node.text &&
  Object.is(before.value, node.value)

/** What the nodes are built from, read so the instance's watch follows it. */
const track = ({ state, options }: View) => {
  const view = state as Props
  const own = options as Props
  void [view.revision, view.expanded, own.value, own.query, own.queryTarget, own.sortKeys]
  void [own.rangeThreshold, own.labels]
}

/**
 * Gives `item` its node, and the members a server copy already holds in its Groups theirs, before
 * they upgrade, as a new copy's are given before it connects.
 */
function giveRow(instance: AnyInstance, item: HTMLElement & Props, node: JsonTreeViewNode) {
  if (!sameNode(item.node as JsonTreeViewNode | undefined, node)) item.node = node
  for (const group of item.querySelectorAll(GROUP)) {
    if (group.parentElement?.closest(ITEM) !== item) continue
    const held = [...group.querySelectorAll(ITEM)].filter(
      (member) => member.parentElement?.closest(GROUP) === group,
    )
    const members = held.length ? api(instance).getMembers(node) : []
    if (held.length === members.length)
      held.forEach((member, index) =>
        giveRow(instance, member as HTMLElement & Props, members[index]!),
      )
  }
}

/** The rows of `nodes`: a copy of the Root's `<template>` for each node, its Items given the node. */
const rows = (
  instance: AnyInstance,
  shown: (view: View) => readonly JsonTreeViewNode[],
  template?: HTMLTemplateElement,
): Each<JsonTreeViewNode> => ({
  entries(view) {
    track(view)
    return shown(view)
  },
  key: (node) => node.id,
  give(nodes, node) {
    // The copy's own Item, not one of its Group's members (a server copy sits in a Group already).
    const own = partsIn(nodes, [ITEM]).filter((element) => {
      const group = element.closest(GROUP)
      return !group || !nodes.some((copy) => copy.contains(group))
    })
    for (const item of own) giveRow(instance, item, node)
  },
  fallback: markup,
  template,
})

/** The elements whose content is their own: written while the author gave them none. */
const owned = new WeakSet<Element>()

/**
 * A part whose content `write` gives while the author wrote none, after each change; content that
 * is its own `text` already (a server template's) is its own too.
 */
const ownContent = (
  text: (element: Element, instance: AnyInstance) => string,
  write: (element: Element, instance: AnyInstance) => void,
): PartHooks => ({
  bind(element, instance) {
    if (hasChildren(element) && element.textContent !== text(element, instance)) {
      const list = element.closest(VIRTUALIZER)
      const part = list && templateIn(list)?.content.querySelector(element.localName)
      if (!part || hasChildren(part)) return undefined
    }
    owned.add(element)
    write(element, instance)
    const stop = followSelect(
      instance,
      (state, options) => [(state as Props).revision, (options as Props).query, options],
      () => write(element, instance),
    )
    return () => {
      stop()
      owned.delete(element)
    }
  },
  attrs(attrs, instance, target) {
    if (owned.has(target)) write(target, instance)
    return attrs
  },
})

const written = new WeakMap<Element, string>()

/** Writes `pieces` as text, a match in a `<mark>`, unless the element already shows them. */
function writePieces(element: Element, pieces: readonly JsonTreeViewTextPiece[]) {
  const html = pieces.map((piece) => `${piece.match ? 1 : 0}${piece.text}`).join('\u0000')
  if (written.get(element) === html) return
  written.set(element, html)
  element.replaceChildren(
    ...pieces.map((piece) => {
      if (!piece.match) return piece.text
      const mark = element.ownerDocument.createElement('mark')
      mark.textContent = piece.text
      return mark
    }),
  )
}

const text = (
  pieces: (json: JsonTreeViewApi, node: JsonTreeViewNode) => JsonTreeViewTextPiece[],
) => {
  const piecesOf = (element: Element, instance: AnyInstance) => {
    const node = nodeOf(instance, element)
    return node ? pieces(api(instance), node) : []
  }
  return joinHooks(
    treePartHooks(ITEM, nodeValue),
    ownContent(
      (element, instance) =>
        piecesOf(element, instance)
          .map((piece) => piece.text)
          .join(''),
      (element, instance) => writePieces(element, piecesOf(element, instance)),
    ),
  )
}

const part = treePartHooks(ITEM, nodeValue)

const countText = (element: Element, instance: AnyInstance) => {
  const node = nodeOf(instance, element)
  return node ? api(instance).json.getCountText(node) : ''
}
const emptyText = (_: Element, instance: AnyInstance) => api(instance).getLabels().noMatches

/** The index a virtualized row's Item has in the flat rows, which it takes as its `index`. */
const virtualIndex = new WeakMap<Element, number>()

const hostStateOf = (collection: readonly unknown[]) => ({
  collection,
  groups: null,
  activeItem: null,
  columns: null,
})

const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/**
 * A virtualized Root's rows: a `<hamur-virtualizer>` on the tree's host channel, which renders
 * the visible rows flat, each a copy of the Root's `<template>` (else the documented row) with
 * no Group, as the five render them; returns the removal.
 */
function renderVirtual(element: HTMLElement, instance: AnyInstance) {
  const doc = element.ownerDocument
  const own = templateIn(element)
  const template = doc.createElement('template')
  template.content.append(own ? own.content.cloneNode(true) : markup(doc))
  for (const group of template.content.querySelectorAll(GROUP)) group.remove()
  const served = element.querySelector<HTMLElement>(`:scope > ${VIRTUALIZER}`)
  const virtualizer = (served ?? doc.createElement(VIRTUALIZER)) as HTMLElement & Props
  virtualizer.scrollElement = null
  virtualizer.host = createVirtualizerHost({
    componentName: 'JsonTreeView',
    itemAria: 'none',
    registry: (instance.api as unknown as TreeApi).virtualizer,
    getItemKey,
  })
  virtualizer.renderItem = (copy: HTMLElement, row: { value: unknown }, index: number) => {
    const node = api(instance).getNode(row.value)
    if (!node) return
    for (const item of partsIn([copy], [ITEM])) {
      virtualIndex.set(item, index)
      if (!sameNode(item.node as JsonTreeViewNode | undefined, node)) item.node = node
    }
  }
  const rowsOf = ({ state, options }: View) => {
    track({ state, options })
    return (state as Props).hostActive
      ? (instance.api as unknown as TreeApi).controller.getRows()
      : EMPTY_ROWS
  }
  let current: readonly unknown[] | undefined
  const stop = instance.watch((tracker) => {
    const next = rowsOf(instance.view(tracker))
    if (next === current) return
    current = next
    virtualizer.hostState = hostStateOf(next)
  })
  virtualizer.prepend(template)
  // Upgrade with the host collection in place so the server's rows never become an empty list.
  if (served) {
    doc.defaultView?.customElements.upgrade(served)
    attach(served)
  } else if (own) own.after(virtualizer)
  else element.prepend(virtualizer)
  return () => {
    stop()
    virtualizer.remove()
  }
}

const EMPTY_ROWS: readonly never[] = []

const parsed = new WeakMap<Element, { json: string; value: unknown }>()

/**
 * The `value` attribute, the JSON text of the value, as an html author writes it, unless a `value`
 * property was written; parsed again only when the text changes, so the value stays the same object.
 */
function jsonAttribute(host: HTMLElement): Props {
  const json = host.getAttribute('value')
  if (json === null || wrote(host, 'value')) return {}
  let last = parsed.get(host)
  if (last?.json !== json) parsed.set(host, (last = { json, value: JSON.parse(json) }))
  return { value: last.value }
}

const root: PartHooks = named(TreeNameCheck, {
  options: (host) => ({
    direction: isRtl(host) ? 'rtl' : 'ltr',
    baseId: host.id || keyOf(host),
    ...jsonAttribute(host),
    ...changeEvents('onHighlightChange', 'onMatchCountChange')(host),
  }),
  // The rows of the top-level nodes, the Empty after them, the status region and the hidden
  // descriptions after the Root.
  bind(element, instance, { host }) {
    const removeStatus = addStatus(host, STATUS, 'after')
    const status = host.nextElementSibling as HTMLElement
    const removeDescriptions = addStatus(status, DESCRIPTIONS, 'after')
    const removeEmpty = addStatus(host, EMPTY, 'append')
    let shown: boolean | undefined
    let stopRows: (() => void) | undefined
    const render = () => {
      const next = Boolean((instance.options as Props).virtualized)
      if (next === shown) return
      shown = next
      stopRows?.()
      stopRows = next
        ? renderVirtual(element, instance)
        : renderEach(
            element,
            instance,
            rows(instance, () => api(instance).getRoots()),
          )
    }
    render()
    const stopMode = followSelect(instance, (_, options) => (options as Props).virtualized, render)
    return () => {
      stopMode()
      stopRows?.()
      removeEmpty()
      removeStatus()
      removeDescriptions()
    }
  },
})

const parts = defineParts(jsonTreeViewPrimitive, jsonTreeViewTags, {
  parts: {
    root,
    item: joinHooks(treeItemHooks(ITEM, nodeValue), {
      // A virtualized row's Item is flat: its place comes from its index in the rows.
      options: (host) =>
        virtualIndex.has(host)
          ? { index: virtualIndex.get(host), parent: null, level: 1, virtual: true }
          : {},
      // A copy's Item has its node before it connects; one the author wrote without it warns.
      bind(_, __, { host }) {
        checkJsonTreeViewParts({ part: 'Item', value: (host as Props).node })
        return undefined
      },
    }),
    itemContent: part,
    itemToggle: part,
    key: text((json, node) => json.json.getKeyPieces(node)),
    value: text((json, node) => json.json.getValuePieces(node)),
    count: joinHooks(
      part,
      ownContent(countText, (element, instance) => {
        const next = countText(element, instance)
        if (element.textContent !== next) element.textContent = next
      }),
    ),
    empty: ownContent(emptyText, (element, instance) => {
      const next = emptyText(element, instance)
      if (element.textContent !== next) element.textContent = next
    }),
    status: { rootOf: (host) => host.previousElementSibling },
    // One span per type description, each the id an Item's `aria-describedby` names.
    descriptions: {
      rootOf(host) {
        let at = host.previousElementSibling
        while (at && at.localName !== ROOT) at = at.previousElementSibling
        return at
      },
      bind(element, instance) {
        const write = () => {
          const spans = api(instance)
            .getDescriptions()
            .map((description) => {
              const span = element.ownerDocument.createElement('span')
              if (description.id) span.id = description.id
              span.textContent = description.text
              return span
            })
          const same =
            spans.length === element.children.length &&
            spans.every((span, index) => span.isEqualNode(element.children[index]))
          if (!same) element.replaceChildren(...spans)
        }
        write()
        return followSelect(
          instance,
          (state, options) => [(state as Props).revision, (options as Props).labels],
          write,
        )
      },
    },
  },
}) as Props

const rootOf = (host: Element) => {
  const element = closestRoot(host, [ROOT])
  return element ? instanceOf(element) : undefined
}

// A Group renders the members of its Item's node with the Root's `<template>`.
const group = defineTreeGroup(GROUP, ITEM, rootOf, nodeValue, (element, tree, item) => {
  const node = (item as Props).node as JsonTreeViewNode | undefined
  const rootElement = closestRoot(element, [ROOT])
  if (!node || !rootElement) return () => {}
  return renderEach(
    element,
    tree,
    rows(
      tree,
      (view) => {
        const current = ((item as Props).node as JsonTreeViewNode | undefined) ?? node
        const own = element as Props
        const open = getTreeRowInfo(
          view.state as TreeView,
          view.options as TreeOptions,
          rowOf(item, ITEM, nodeValue),
        ).expanded
        return open || own.keepMounted || own.hiddenUntilFound ? api(tree).getMembers(current) : []
      },
      templateIn(rootElement) ?? undefined,
    ),
  )
})

/**
 * A read-only tree of one value that came from JSON, the `value` property or the JSON text of the
 * `value` attribute: `<hamur-json-tree-view>` renders a copy of
 * its `<template>` (else the documented row) for each top-level node, and each Group one for each
 * member while it is shown; the Key, Value and Count show the node's texts while they are empty.
 * The status region and the type descriptions follow the Root.
 */
export const JsonTreeView = {
  Root: parts.Root,
  Item: parts.Item,
  ItemContent: parts.ItemContent,
  ItemToggle: parts.ItemToggle,
  Key: parts.Key,
  Value: parts.Value,
  Count: parts.Count,
  Group: group.Root,
} as Record<string, { new (): HTMLElement; prototype: HTMLElement }>
