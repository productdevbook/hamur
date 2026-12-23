import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type { VirtualizerItemChannel, VirtualizerRow } from '@hamur/ui-dom'
import {
  getVirtualizerPartLayoutStyles,
  getVirtualizerPartView,
  virtualizerPrimitive,
  virtualizerTags,
} from '@hamur/ui-dom/virtualizer'
import type { VirtualizerApi, VirtualizerOptions, VirtualizerView } from '@hamur/ui-dom/virtualizer'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { isRtl } from '../internals/field'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { Elements, NativeBinding } from '../internals/primitive'

type Props = Record<string, any>
type Ref = (element: Element | null) => void

const ROOT = `${ELEMENT_PREFIX}-virtualizer`
const TREE = `${ELEMENT_PREFIX}-json-tree-view`
const TABLE_BODY = 'tbody[data-slot="virtualizer"]'
const PADDING = '[data-slot="virtualizer-padding"]'

type BindPart = (slot: string, element: HTMLElement, props: Props) => NativeBinding

/** The table layout's Root: the author's `<tbody data-slot="virtualizer">` in their table. */
const tableBodyOf = (host: HTMLElement) =>
  [...host.querySelectorAll<HTMLElement>(TABLE_BODY)].find(
    (body) => body.parentElement?.closest(ROOT) === host,
  ) ?? null

/** The root's callbacks that fill a copy of a template: `renderItem`, `renderGroupHeader`. */
interface Renderers {
  renderItem?: ((element: HTMLElement, item: unknown, index: number) => void) | undefined
  renderGroupHeader?:
    | ((element: HTMLElement, group: unknown, groupIndex: number) => void)
    | undefined
}

const kebab = (name: string) =>
  name.startsWith('--') ? name : name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
const UNITLESS = /^(?:opacity|zIndex|flex|flexGrow|flexShrink|order|lineHeight|fontWeight|zoom)$/

/** A copy of an author's template and what the last render wrote on it. */
interface Copy {
  element: HTMLElement
  styles: Set<string>
  attributes: Set<string>
  ref: Ref | undefined
  filled: unknown[]
}

function copyOf(template: HTMLTemplateElement | null, served?: HTMLElement): Copy | undefined {
  const first = template?.content.firstElementChild
  if (!template || !first) return undefined
  const element = served ?? (template.ownerDocument.importNode(first, true) as HTMLElement)
  return { element, styles: new Set(), attributes: new Set(), ref: undefined, filled: [] }
}

/** Writes the props of the five's template onto a copy: its attributes, its style and its ref. */
function apply(copy: Copy, props: Props) {
  const { element } = copy
  const styles = new Set<string>()
  const attributes = new Set<string>()
  let ref: Ref | undefined
  for (const [name, value] of Object.entries(props)) {
    if (name === 'ref') ref = value
    else if (name === 'style') {
      for (const [key, raw] of Object.entries(value as Props)) {
        const property = kebab(key)
        const text =
          typeof raw === 'number' && raw !== 0 && !key.startsWith('--') && !UNITLESS.test(key)
            ? `${raw}px`
            : String(raw)
        if (element.style.getPropertyValue(property) !== text)
          element.style.setProperty(property, text)
        styles.add(property)
      }
    } else if (value === undefined || value === null || value === false) continue
    else {
      const text = value === true ? (name.startsWith('aria-') ? 'true' : '') : String(value)
      if (element.getAttribute(name) !== text) element.setAttribute(name, text)
      attributes.add(name)
    }
  }
  for (const name of copy.styles) if (!styles.has(name)) element.style.removeProperty(name)
  for (const name of copy.attributes) if (!attributes.has(name)) element.removeAttribute(name)
  copy.styles = styles
  copy.attributes = attributes
  if (ref !== copy.ref) {
    copy.ref?.(null)
    copy.ref = ref
    ref?.(element)
  }
}

const release = (copy: Copy | undefined) => {
  copy?.ref?.(null)
  copy?.element.remove()
}

/** Drops the entries of `map` that `used` does not name. */
function prune<T>(map: Map<string, T>, used: Set<string>, drop: (value: T) => void) {
  for (const [key, value] of map) {
    if (used.has(key)) continue
    drop(value)
    map.delete(key)
  }
}

/** Puts `nodes` in `parent` in order after `after`, moving only the ones out of place. */
function order(parent: Element, nodes: readonly Element[], after: Element | null) {
  let at = after ? after.nextElementSibling : parent.firstElementChild
  for (const node of nodes) {
    if (node !== at) parent.insertBefore(node, at)
    at = node.nextElementSibling
  }
}

/**
 * Draws the controller's rows into the Root, as the five's renderers do: the spacer and the window,
 * the group wrappers with their headers, the row wrappers with a copy of the author's `<template>`
 * per item, and the trailing content; then `afterRender()`. In the table layout `root` is the
 * `<tbody>`: each copy is a row of it, and the padding rows are `<tbody>`s around it.
 */
function drawRows(
  host: HTMLElement & Renderers,
  root: HTMLElement,
  instance: AnyInstance,
  bindPart: BindPart,
) {
  const doc = host.ownerDocument
  const table = root !== host
  const template = (selector: string) =>
    host.querySelector<HTMLTemplateElement>(`:scope > template${selector}`)
  // A reflected option is set only when it changes, so its attribute is not written again.
  const set = (element: Props, name: string, value: unknown) => {
    if (element[name] !== value) element[name] = value
  }
  const make = (part: string) => doc.createElement(`${ROOT}-${part}`) as HTMLElement & Props
  const tree = (host as Props).host?.componentName === 'JsonTreeView'
  const part = (name: string) =>
    (tree && host.querySelector<HTMLElement>(`:scope > ${ROOT}-${name}`)) || make(name)
  const spacer = part('spacer')
  const window = part('window')
  // The tree serves a flat window, one Item per row in collection order.
  const served = [...window.querySelectorAll<HTMLElement & Props>(`:scope > ${ROOT}-row`)]
  const rows = new Map<string, HTMLElement & Props>()
  const items = new Map<string, Copy>()
  const groups = new Map<string, HTMLElement & Props>()
  const headers = new Map<string, Copy>()
  let trailing: { wrapper: HTMLElement & Props; copy: Copy | undefined } | undefined
  const paddings = new Map<'before' | 'after', { body: HTMLElement; unbind: NativeBinding }>()
  const padding = (key: 'before' | 'after') => {
    let entry = paddings.get(key)
    if (!entry) {
      // A server template's padding row is adopted.
      const beside = key === 'before' ? root.previousElementSibling : root.nextElementSibling
      const written = beside?.localName === 'tbody' && beside.querySelector(`:scope > ${PADDING}`)
      const body = written ? (beside as HTMLElement) : doc.createElement('tbody')
      const row = (written || body.appendChild(doc.createElement('tr'))) as HTMLElement
      entry = { body, unbind: bindPart('padding', row, { key }) }
      paddings.set(key, entry)
    }
    return entry.body
  }
  const dropPadding = () => {
    for (const entry of paddings.values()) {
      entry.unbind()
      entry.body.remove()
    }
    paddings.clear()
  }
  const id = keyOf(host)

  const draw = () => {
    const api = instance.api as unknown as VirtualizerApi
    const state = instance.state as VirtualizerView
    const options = instance.options as VirtualizerOptions
    const view = getVirtualizerPartView(state, options)
    const { controller, snapshot, collection, groups: source } = view
    const styles = getVirtualizerPartLayoutStyles(state, options)
    const count = collection.length
    const usedRows = new Set<string>()
    const usedItems = new Set<string>()
    const usedGroups = new Set<string>()
    const usedHeaders = new Set<string>()
    const itemTemplate = template(':not([data-group-header],[data-trailing])')

    const drawItem = (index: number, row: VirtualizerRow) => {
      const key = `${row.key}\u0000${index}`
      usedItems.add(key)
      let copy = items.get(key)
      if (!copy) {
        copy = copyOf(itemTemplate, served[row.index]?.firstElementChild as HTMLElement | undefined)
        if (!copy) return undefined
        items.set(key, copy)
      }
      const channel: VirtualizerItemChannel = controller.getItemChannel(index, row.retained)
      const { columnStart: _start, columnEnd: _end, ...props } = channel.props
      apply(copy, props)
      const item = collection[index]
      if (copy.filled[0] !== item || copy.filled[1] !== index) {
        copy.filled = [item, index]
        host.renderItem?.(copy.element, item, index)
      }
      return copy.element
    }

    const drawRow = (row: VirtualizerRow) => {
      if (row.items.some((index) => index >= count)) return undefined
      if (table) return drawItem(row.items[0], row) as (HTMLElement & Props) | undefined
      usedRows.add(row.key)
      const wrapper = rows.get(row.key) ?? served[row.index] ?? make('row')
      rows.set(row.key, wrapper)
      wrapper.key = row.key
      wrapper.row = row
      set(wrapper, 'measured', snapshot.enabled)
      const elements = row.items
        .map((index) => drawItem(index, row))
        .filter((element): element is HTMLElement => element !== undefined)
      order(wrapper, elements, null)
      return wrapper
    }

    const content: Element[] = []
    for (const section of snapshot.sections) {
      const drawn = section.rows
        .map(drawRow)
        .filter((element): element is HTMLElement & Props => element !== undefined)
      if (section.group === -1 || !source) {
        content.push(...drawn)
        continue
      }
      usedGroups.add(section.key)
      let group = groups.get(section.key)
      if (!group) {
        group = make('group')
        groups.set(section.key, group)
      }
      const headerId = `${id}-group-${section.group}`
      const headerTemplate = template('[data-group-header]')
      let header: HTMLElement | undefined
      if (headerTemplate) {
        usedHeaders.add(section.key)
        let copy = headers.get(section.key)
        if (!copy) {
          copy = copyOf(headerTemplate)
          if (copy) headers.set(section.key, copy)
        }
        if (copy) {
          const { hidden, ...props } = getVirtualizerHeaderProps({
            id: headerId,
            hidden: section.header === 'hidden',
            ref:
              snapshot.enabled && section.header === 'shown' && section.headerKey
                ? controller.measureRef(section.headerKey)
                : undefined,
          }) as Props
          apply(copy, { ...props, hidden })
          const value = source[section.group]
          if (copy.filled[0] !== value || copy.filled[1] !== section.group) {
            copy.filled = [value, section.group]
            host.renderGroupHeader?.(copy.element, value, section.group)
          }
          header = copy.element
        }
      }
      group.key = section.key
      set(group, 'labelledBy', header ? headerId : undefined)
      order(group, header ? [header, ...drawn] : drawn, null)
      content.push(group)
    }

    const trailingTemplate = template('[data-trailing]')
    if (trailingTemplate && snapshot.showTrailing) {
      if (!trailing) trailing = { wrapper: make('trailing'), copy: copyOf(trailingTemplate) }
      if (table) {
        if (trailing.copy) content.push(trailing.copy.element)
      } else {
        set(trailing.wrapper, 'measured', snapshot.enabled)
        if (trailing.copy) order(trailing.wrapper, [trailing.copy.element], null)
        content.push(trailing.wrapper)
      }
    } else if (trailing) {
      trailing.copy?.element.remove()
      trailing.wrapper.remove()
      trailing = undefined
    }

    prune(items, usedItems, release)
    prune(headers, usedHeaders, release)
    prune(rows, usedRows, (row) => row.remove())
    prune(groups, usedGroups, (group) => group.remove())

    if (table) {
      order(root, content, null)
      if (snapshot.enabled) {
        const before = padding('before')
        const after = padding('after')
        if (root.previousElementSibling !== before) root.before(before)
        if (root.nextElementSibling !== after) root.after(after)
      } else dropPadding()
      api.afterRender()
      return
    }
    const last = [...host.querySelectorAll(':scope > template')].at(-1) ?? null
    const top: Element[] = []
    if (styles.spacer) top.push(spacer)
    else spacer.remove()
    if (styles.window) {
      order(window, content, null)
      top.push(window)
    } else {
      window.remove()
      top.push(...content)
    }
    order(host, top, last)
    api.afterRender()
  }

  const drawn = ['spacer', 'window', 'row', 'group', 'trailing']
    .map((name) => `:scope > ${ROOT}-${name}`)
    .join(',')
  for (const child of host.querySelectorAll(drawn))
    if (child !== spacer && child !== window) child.remove()
  if (table) root.replaceChildren()
  const stop = afterCommit(host, instance, draw)
  draw()
  for (const row of served) if (rows.get(row.key) !== row) row.remove()
  served.length = 0
  return () => {
    stop()
    for (const copy of items.values()) release(copy)
    for (const copy of headers.values()) release(copy)
    for (const node of [spacer, window, ...rows.values(), ...groups.values()]) node.remove()
    trailing?.wrapper.remove()
    trailing?.copy?.element.remove()
    dropPadding()
  }
}

const parts: Elements<typeof virtualizerPrimitive, typeof virtualizerTags> = defineParts(
  virtualizerPrimitive,
  virtualizerTags,
  {
    parts: {
      // The direction of the page around it, for a window scroller.
      root: {
        options: (host) => ({ direction: isRtl(host) ? 'rtl' : 'ltr' }),
        defer(host) {
          const parent = host.parentElement
          if (parent?.localName !== TREE || (host as Props).hostState) return false
          const flag = parent.getAttribute('virtualized')
          return (parent as Props).virtualized ?? (flag !== null && flag !== 'false')
        },
        target: (host) => ((host as Props).layout === 'table' ? tableBodyOf(host) : undefined),
        bind: (element, instance, { host, bindPart }) =>
          drawRows(host, element, instance, bindPart),
      },
    },
    native: ['padding'],
  },
)

/**
 * Renders only the items of a long collection near the scroll position: `<hamur-virtualizer>`
 * with its `items` and a `<template>` it copies for each rendered item, which its `renderItem`
 * fills. A `<template data-group-header>` is each group's header (`renderGroupHeader`), a
 * `<template data-trailing>` the content after the last row. With `layout="table"` the element
 * goes around your `<table>`, whose `<tbody data-slot="virtualizer">` is the Root that holds a
 * `<tr>` copy per item, between the padding rows it adds.
 */
export const Virtualizer = parts.Root
