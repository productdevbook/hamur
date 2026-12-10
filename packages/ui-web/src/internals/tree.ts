/**
 * What the trees (Tree, TreeSelect, JSON Tree View) add to their parts on web, over
 * `@hamur/ui-dom/tree`: an Item's row (its key, value, depth from the Items around it, `active` and
 * the id of its content), which the parts inside it read as their `row` prop and follow while it
 * changes, and the Group, an instance of its own given its tree's instance and its Item's row.
 * The Items are the author's markup.
 */
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import {
  checkTreeGroup,
  getTreeGroupAnimationOverride,
  getTreeRowInfo,
  treeGroupPrimitive,
  treeGroupTags,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { keyOf } from './composite'
import type { FormControl } from './form'
import { listForm } from './list-form'
import { defineParts, instanceOf, parentOf } from './primitive'
import type { PartHooks } from './primitive'

type ItemElement = HTMLElement & { value?: unknown; active?: boolean }

/** The value an Item stands for: its `value` property, else the attribute (a string). */
export type ItemValue = (item: Element) => unknown

const valueProp: ItemValue = (item) =>
  (item as ItemElement).value ?? item.getAttribute('value') ?? null

const rows = new WeakMap<Element, TreeItemRow>()
const readers = new WeakMap<Element, Set<() => void>>()

const notify = (item: Element) => {
  for (const read of readers.get(item) ?? []) read()
}

/** Calls `read` when the row of `item` changes; returns the removal. */
function follow(item: Element, read: () => void) {
  let set = readers.get(item)
  if (!set) readers.set(item, (set = new Set()))
  set.add(read)
  return () => set.delete(read)
}

/** The Item around `host`, not `host` itself. */
export const itemAround = (host: Element, itemTag: string) =>
  host.parentElement?.closest(itemTag) ?? null

/** The row of an Item; a new one when its value, depth or `active` changed, which its readers hear. */
export function rowOf(item: Element, itemTag: string, value: ItemValue = valueProp): TreeItemRow {
  const parent = itemAround(item, itemTag)
  const level = parent ? rowOf(parent, itemTag, value).level + 1 : 1
  const current = value(item)
  const active = Boolean((item as ItemElement).active)
  const before = rows.get(item)
  if (
    before &&
    Object.is(before.value, current) &&
    before.level === level &&
    before.active === active
  )
    return before
  const key = keyOf(item).replace(/^base-ui-/, '')
  const row = { key, value: current, level, active, contentId: `base-ui-${key}-content` }
  rows.set(item, row)
  if (before) queueMicrotask(() => notify(item))
  return row
}

/** An Item: its row's key, its parent Item's value and its depth; read again when they change. */
export const treeItemHooks = (itemTag: string, value: ItemValue = valueProp): PartHooks => ({
  options(host) {
    const row = rowOf(host, itemTag, value)
    const parent = itemAround(host, itemTag)
    return {
      key: row.key,
      value: row.value,
      parent: parent ? rowOf(parent, itemTag, value).value : null,
      level: row.level,
      contentId: row.contentId,
      virtual: false,
    }
  },
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    const parent = itemAround(host, itemTag)
    const stop = parent && follow(parent, refresh)
    return () => {
      observer.disconnect()
      stop?.()
    }
  },
})

/** A part placed in an Item: its own key and the Item's row, followed while it changes. */
export const treePartHooks = (itemTag: string, value: ItemValue = valueProp): PartHooks => ({
  options(host) {
    const item = itemAround(host, itemTag)
    return { key: keyOf(host), row: item ? rowOf(item, itemTag, value) : undefined }
  },
  bind(_, __, { host, refresh }) {
    const item = itemAround(host, itemTag)
    return item ? follow(item, refresh) : undefined
  },
})

/** The root element of `tags` around `host`, across a portal its popup moved. */
export function closestRoot(host: Element, tags: readonly string[]) {
  let at = parentOf(host)
  while (at && !tags.includes(at.localName)) at = parentOf(at)
  return at
}

const holding = new WeakSet<Element>()

/**
 * A browser blurs the focused item while a closing Group takes it out, before the item
 * unregisters: the Group keeps that one focusout from the tree, which then hears no focus leaving,
 * as when the five unmount the item, and moves the focus to the closed parent.
 */
function holdFocusOut(
  group: HTMLElement,
  instance: AnyInstance,
  itemTag: string,
  value: ItemValue,
) {
  const tree = (instance.options as { root?: AnyInstance }).root
  const item = itemAround(group, itemTag)
  if (!tree || !item || holding.has(group)) return
  if (!contains(group, activeElement(group.ownerDocument))) return
  const own = group as unknown as { keepMounted?: boolean; hiddenUntilFound?: boolean }
  if (own.keepMounted || own.hiddenUntilFound) return
  const row = rowOf(item, itemTag, value)
  if (getTreeRowInfo(tree.state as TreeView, tree.options as TreeOptions, row).expanded) return
  holding.add(group)
  const hold = (event: Event) => {
    group.removeEventListener('focusout', hold)
    holding.delete(group)
    if ((event as FocusEvent).relatedTarget === null) event.stopPropagation()
  }
  group.addEventListener('focusout', hold)
}

/**
 * The Group element `name` (Tree's `<hamur-tree-group>`): an instance of the group primitive
 * whose `root` is the tree `rootOf` gives and whose `row` is its Item's, registered with the tree
 * while it is in the document. `animation-name: none` follows the author's style while an open
 * must not replay its keyframes.
 */
export function defineTreeGroup(
  name: string,
  itemTag: string,
  rootOf: (host: Element) => AnyInstance | undefined,
  value: ItemValue = valueProp,
  /** Renders the members while the Group is shown (a JSON Tree View's); returns the removal. */
  members?: (element: Element, tree: AnyInstance, item: Element) => () => void,
) {
  return defineParts(treeGroupPrimitive, treeGroupTags, {
    names: { root: name, parts: name },
    rootSlot: 'panel',
    parts: {
      panel: {
        options(host) {
          const item = itemAround(host, itemTag)
          return { root: rootOf(host), row: item ? rowOf(item, itemTag, value) : undefined }
        },
        bind(_, instance, { host, refresh }) {
          const item = itemAround(host, itemTag)
          checkTreeGroup(item !== null)
          const tree = (instance.options as { root?: AnyInstance }).root
          if (!item || !tree) return undefined
          const stop = follow(item, refresh)
          const release = (tree.api as unknown as TreeApi).registerGroup(
            rowOf(item, itemTag, value).key,
          )
          const remove = members?.(host, tree, item)
          return () => {
            stop()
            release()
            remove?.()
          }
        },
        attrs(attrs, instance, target) {
          holdFocusOut(target, instance, itemTag, value)
          return getTreeGroupAnimationOverride(instance)
            ? { ...attrs, style: `${attrs.style ?? ''};animation-name:none` }
            : attrs
        },
      },
    },
  })
}

/** The instance of the root element of `tags` around `host`. */
export const rootInstanceOf = (host: Element, tags: readonly string[]) => {
  const root = closestRoot(host, tags)
  return root ? instanceOf(root) : undefined
}

type View = { state: unknown; options: unknown }
type Hidden = {
  input: { name: string | undefined; value: string; required: boolean }
  entries: readonly { name: string; value: string }[]
}
type FormFlags = { form?: string; disabled: boolean; readOnly: boolean }

/**
 * The form side of a tree (Tree, TreeSelect, Cascader): the input the Field validates, written from
 * `hidden` (the name and value of a single value, the required state), and one entry per value of
 * a multiple one. The controller follows the input's form, whose reset puts back `defaultValue`
 * with its event as the five's hidden input does; the root's `formResetCallback` then has nothing
 * to do, and must not reset the expansion or the highlight.
 */
export const treeForm = (
  hidden: (view: View) => Hidden,
  controller: (view: View) => { syncForm(input: HTMLInputElement | null): void },
): typeof FormControl =>
  class extends listForm({
    main: 'input',
    write(view, input) {
      const { name, value, required } = hidden(view).input
      const options = view.options as FormFlags
      const set = (key: string, next: string | undefined) =>
        next === undefined ? input.removeAttribute(key) : input.setAttribute(key, next)
      set('name', name)
      set('form', options.form)
      input.value = value
      input.required = required
      input.disabled = options.disabled
      input.readOnly = options.readOnly
      controller(view).syncForm(input)
    },
    entries(instance) {
      if ((instance.options as FormFlags).disabled) return []
      return hidden(instance).entries.map((entry) => [entry.name, entry.value] as const)
    },
  }) {
    static ownReset = true
  }

const defaults = new WeakMap<Element, unknown>()

/** The value a tree root started with: the `defaultValue` its form reset puts back. */
export function defaultValueOf(host: Element) {
  if (!defaults.has(host)) defaults.set(host, (host as { value?: unknown }).value)
  return { defaultValue: defaults.get(host) }
}
