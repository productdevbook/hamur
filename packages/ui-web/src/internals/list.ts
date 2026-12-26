/**
 * What the list components (Listbox, Select, Combobox, Autocomplete) add to their parts on web:
 * an item's key and value, a group named by its label, and the hidden inputs of a form value.
 * The items are the author's markup: each `<hamur-<id>-item>` is a part of its own.
 */
import {
  findItemIndex,
  hasNullItemLabel,
  resolveSelectedLabel,
  resolveSelectedLabels,
  stringifyAsValue,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { focusElementWithVisible, isLabelPress } from '@hamur/ui-dom/label'
import { markInitialLiveRegionText } from '@hamur/ui-dom/popups/filterDropdown'
import { keyOf } from './composite'
import { FIELD, FIELDSET, LABELABLE, contextOf, followContext } from './form'
import { labelRuns } from './field'
import type { Labelable } from './field'
import { hasChildren } from './primitive'
import type { PartHooks } from './primitive'

type Props = Record<string, any>

const generated = new WeakMap<Element, string>()

/** The id of the control of the root `rootTag` around `host`: the author's, its Field's, else its own. */
export function controlIdOf(host: Element, rootTag: string) {
  const root = host.closest(rootTag)
  if (!root) return undefined
  if (root.id) return root.id
  const labelable = contextOf(root, LABELABLE)?.value as Labelable | undefined
  let own = generated.get(root)
  if (!own) generated.set(root, (own = `base-ui-${keyOf(root)}`))
  return labelable?.controlId ?? own
}

/**
 * A root's options its Field gives (`name`) and, with `rootTag`, the id of its control, which an
 * author's `id` replaces; read again when the Field or its labelable scope changes.
 */
export const withRootOptions = (hooks: PartHooks, rootTag?: string): PartHooks => ({
  ...hooks,
  options(host) {
    const name = (contextOf(host, FIELD)?.value as { name?: string } | undefined)?.name
    return {
      ...(rootTag ? { id: controlIdOf(host, rootTag) } : {}),
      ...(name == null ? {} : { name }),
    }
  },
  bind(element, instance, part) {
    const stop = hooks.bind?.(element, instance, part)
    const follows = [FIELD, LABELABLE].map((key) => followContext(part.host, key, part.refresh))
    return () => {
      for (const follow of follows) follow()
      ;(stop as (() => void) | undefined)?.()
    }
  },
})

/** A trigger or input with no `id` of its own is the root's control: it takes the control's id. */
export const controlHooks = (rootTag: string): PartHooks => ({
  options(host) {
    const control = host.firstElementChild
    if (control && !control.id) control.id = controlIdOf(host, rootTag) ?? ''
    return {}
  },
})

/** An item's key, and its value: the `value` property, else the attribute (a string). */
export const itemHooks: PartHooks = {
  options(host) {
    const value = (host as Props).value ?? host.getAttribute('value') ?? undefined
    return { key: keyOf(host), value }
  },
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    return () => observer.disconnect()
  },
}

/** An indicator names the value of the item it is in, which it follows, and keeps its own presence. */
export const indicatorHooks = (itemTag: string): PartHooks => ({
  options(host) {
    const item = host.closest(itemTag) as Props | null
    const value = item ? (item.value ?? item.getAttribute('value') ?? undefined) : undefined
    return { key: keyOf(host), value }
  },
  bind(_, __, { host, refresh }) {
    const item = host.closest(itemTag)
    if (!item) return undefined
    const observer = new MutationObserver(refresh)
    observer.observe(item, { attributes: true, attributeFilter: ['value'] })
    return () => observer.disconnect()
  },
})

/** The label of `group`: the `label` element of its own, not of a group inside it. */
const labelOf = (group: Element, tag: string) =>
  [...group.querySelectorAll(tag)].find((label) => label.closest(group.localName) === group)

/** A group's `aria-labelledby` is the id of its label, which has one by now. */
export const groupHooks = (labelTag: string): PartHooks => ({
  options(host) {
    const label = labelOf(host, labelTag)
    if (label && !label.id) label.id = keyOf(label)
    return { labelId: label?.id }
  },
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['id'],
    })
    return () => observer.disconnect()
  },
})

/**
 * The items a filter leaves out are not in the list: while the root has `items` (or
 * `filteredItems`, or `always`, a kind that gives its own), an item whose value is not among the
 * filtered values, and a group with none left, are taken out of the document and put back in
 * their place when the filter lets them in.
 */
export const filteredList = (itemTag: string, groupTag: string, always = false): PartHooks => ({
  bind(element, instance) {
    const parked = new Map<Element, Comment>()
    const groups = new Map<Element, Element | null>()
    const put = (node: Element, away: boolean) => {
      const marker = parked.get(node)
      if (away && !marker) {
        const comment = node.ownerDocument.createComment('')
        node.replaceWith(comment)
        parked.set(node, comment)
      } else if (!away && marker) {
        marker.replaceWith(node)
        parked.delete(node)
      }
    }
    const stop = instance.watch((tracker) => {
      const { state, options } = instance.view(tracker) as { state: Props; options: Props }
      const filtering = always || options.items !== undefined || options.filteredItems !== undefined
      const values = state.flatFilteredValues as readonly unknown[]
      const same = (item: unknown, value: unknown) =>
        Object.is(item, value) || Boolean(options.isItemEqualToValue?.(item, value))
      const items = new Set([
        ...element.querySelectorAll(itemTag),
        ...[...parked.keys()].filter((node) => node.localName === itemTag),
      ])
      for (const group of groups.values())
        for (const item of group?.querySelectorAll(itemTag) ?? []) items.add(item)
      const kept = new Map<Element, boolean>()
      for (const item of items) {
        const value = (item as Props).value ?? item.getAttribute('value') ?? null
        kept.set(item, !filtering || findItemIndex(values, value, same) >= 0)
        if (!groups.has(item)) groups.set(item, item.parentElement?.closest(groupTag) ?? null)
      }
      for (const [item, keep] of kept) {
        const group = groups.get(item)
        if (!group || !filtering) put(item, !keep)
      }
      for (const group of new Set(groups.values())) {
        if (!group) continue
        const own = [...items].filter((item) => groups.get(item) === group)
        const keep = !filtering || own.some((item) => kept.get(item))
        put(group, !keep)
        if (keep) for (const item of own) put(item, !kept.get(item))
      }
    })
    return () => {
      stop()
      for (const node of parked.keys()) put(node, false)
    }
  },
})

/** A part repeated by the markup is told apart by its element. */
export const keyedHooks: PartHooks = { options: (host) => ({ key: keyOf(host) }) }

/** A live region that shows its content only while `shown` holds of the state: an Empty's while the list is empty. */
export const shownWhen = (shown: (state: Props) => boolean): PartHooks => ({
  bind(element, instance) {
    const kept = element.ownerDocument.createDocumentFragment()
    let restore: (() => void) | undefined
    let first = true
    const stop = instance.watch((tracker) => {
      if (!shown(instance.view(tracker).state as Props)) {
        restore?.()
        restore = undefined
        kept.append(...element.childNodes)
      } else {
        element.append(kept)
        if (first) restore = markInitialLiveRegionText(element)
      }
      first = false
    })
    return () => {
      stop()
      restore?.()
      element.append(kept)
    }
  },
})

export const emptyHooks = shownWhen((state) => Boolean(state.empty))

/** A live region's first text is not announced as a change. */
export const liveHooks: PartHooks = { bind: (element) => markInitialLiveRegionText(element) }

/**
 * A Label: it names the control with its id (the author's, else one it is given) in its Field's
 * scope, and `own` tells the root; a press on it keeps the focus where it is.
 */
export const labelHooks = (
  own?: (instance: AnyInstance, id: string | undefined) => void,
  control?: (instance: AnyInstance) => HTMLElement | null | undefined,
): PartHooks => ({
  options(host) {
    if (!host.id) host.id = `base-ui-${keyOf(host)}`
    return {}
  },
  bind(_, instance, { host }) {
    const id = host.id
    const scope = (contextOf(host, LABELABLE)?.value as Labelable | undefined)?.scope()
    scope?.setLabelId(() => id)
    own?.(instance, id)
    labelRuns.get(instance)?.()
    const press = (event: Event) => event.preventDefault()
    // A click on the label focuses the control, without opening it.
    const focus = (event: Event) => {
      const target = control?.(instance)
      if (target && isLabelPress(event as MouseEvent)) focusElementWithVisible(target)
    }
    host.addEventListener('pointerdown', press)
    host.addEventListener('click', focus)
    return () => {
      host.removeEventListener('pointerdown', press)
      host.removeEventListener('click', focus)
      scope?.setLabelId((current) => (current === id ? undefined : current))
      own?.(instance, undefined)
    }
  },
})

/** The hidden entries a form reads of a multiple value, one per selected value. */
export function multipleEntries(
  instance: AnyInstance,
  values: (instance: AnyInstance) => unknown,
  name: (instance: AnyInstance) => string | undefined,
) {
  const options = instance.options as Props
  const current = values(instance)
  const key = name(instance)
  if (!key || options.disabled || !Array.isArray(current)) return []
  return current.map((entry) => [key, stringifyAsValue(entry, options.itemToStringValue)] as const)
}

const managed = new WeakSet<Element>()

/**
 * A Value part with no children of its own shows the selected labels (or its `placeholder`
 * attribute while nothing is selected); `read` gives the root's value, items and label function.
 */
export const valueHooks = (
  read: (
    state: any,
    options: Props,
    instance: AnyInstance,
  ) => { value: unknown; filled: boolean; multiple: boolean; itemToStringLabel?: unknown },
): PartHooks => ({
  bind(element, instance, { host }) {
    if (!managed.has(element) && hasChildren(element)) return undefined
    managed.add(element)
    return instance.watch((tracker) => {
      const { state, options } = instance.view(tracker) as { state: any; options: Props }
      const { items } = options
      const {
        value,
        filled,
        multiple,
        itemToStringLabel = options.itemToStringLabel,
      } = read(state, options, instance) as {
        value: unknown
        filled: boolean
        multiple: boolean
        itemToStringLabel?: any
      }
      const placeholder = host.getAttribute('placeholder')
      const text =
        !filled && placeholder != null && !hasNullItemLabel(items)
          ? placeholder
          : multiple && Array.isArray(value)
            ? resolveSelectedLabels(value, items, itemToStringLabel).join(', ')
            : String(resolveSelectedLabel(value, items, itemToStringLabel) ?? '')
      if (element.textContent !== text) element.textContent = text
    })
  },
})

/**
 * A list with no accessible name warns in development (`Check`, a ListboxNameCheck or a
 * TreeNameCheck), once its Field's label had its chance.
 */
export const named = (
  Check: new () => { check(name: unknown): void; dispose(): void },
  hooks: PartHooks,
): PartHooks => ({
  ...hooks,
  bind(element, instance, part) {
    const stop = hooks.bind?.(element, instance, part)
    const { host } = part
    const check = new Check()
    const run = () =>
      check.check(
        (contextOf(host, LABELABLE)?.value as Labelable | undefined)?.labelId ??
          (contextOf(host, FIELDSET)?.value as { legendId?: string } | undefined)?.legendId ??
          host.getAttribute('aria-labelledby') ??
          host.getAttribute('aria-label'),
      )
    run()
    const follows = [LABELABLE, FIELDSET].map((key) => followContext(host, key, run))
    return () => {
      for (const follow of follows) follow()
      check.dispose()
      ;(stop as (() => void) | undefined)?.()
    }
  },
})
