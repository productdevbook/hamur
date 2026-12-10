import { getListboxHiddenInputs } from '@hamur/ui-dom/listbox'
import {
  SortableListFieldLink,
  getSortableListInstructions,
  sortableListPrimitive,
  sortableListTags,
} from '@hamur/ui-dom/sortable-list'
import type { SortableListApi, SortableListOptions } from '@hamur/ui-dom/sortable-list'
import { afterCommit } from '../internals/commit'
import { keyOf } from '../internals/composite'
import { groupRoot, isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { multipleEntries } from '../internals/list'
import { listForm } from '../internals/list-form'
import { ownParts } from '../internals/own-parts'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts, moveBefore } from '../internals/primitive'
import type { Elements, PartHooks } from '../internals/primitive'
import { fallbackText } from '../internals/text'

type Props = Record<string, any>

const ROOT = `${ELEMENT_PREFIX}-sortable-list`
const ITEM = `${ROOT}-item`

const valueOfItem = (item: Element) =>
  (item as Props).value ?? item.getAttribute('value') ?? undefined

const valueOf = (view: { state: unknown }) => (view.state as { value: readonly unknown[] }).value

const group = groupRoot(SortableListFieldLink, { scoped: false, groupField: true })
const own = ownParts('sortable-list', [], ['instructions', 'status'])

/** The Root: its Field's control through its link, its instructions and status region last, and the controller after each commit. */
const root: PartHooks = {
  ...group,
  options: (host) => ({ direction: isRtl(host) ? 'rtl' : 'ltr' }),
  bind(element, instance, part) {
    const stopGroup = group.bind!(element, instance, part)
    const stopOwn = own.bind!(element, instance, part)
    const afterRender = () => (instance.api as unknown as SortableListApi).afterRender()
    const stop = afterCommit(part.host, instance, afterRender)
    queueMicrotask(() => {
      if (!instance.destroyed && part.host.isConnected) afterRender()
    })
    return () => {
      stop()
      stopOwn?.()
      stopGroup?.()
    }
  },
}

/** The List puts its Items in the order of the Root's value, as the five render them from it. */
const list: PartHooks = {
  bind(element, instance) {
    let queued = false
    const sort = () => {
      queued = false
      const order = valueOf(instance)
      const options = instance.options as SortableListOptions
      const equal = options.isItemEqualToValue ?? Object.is
      const items = [...element.children].filter((child) => child.localName === ITEM)
      const rank = (item: Element) => {
        const value = valueOfItem(item)
        const index = order.findIndex((entry) => equal(value, entry))
        return index === -1 ? order.length : index
      }
      const sorted = items
        .map((item, index) => ({ item, index, rank: rank(item) }))
        .sort((a, b) => a.rank - b.rank || a.index - b.index)
        .map((entry) => entry.item)
      if (sorted.every((item, index) => item === items[index])) return
      let before: Node | null = items.at(-1)?.nextSibling ?? null
      for (let index = sorted.length - 1; index >= 0; index -= 1) {
        moveBefore(element, sorted[index], before)
        before = sorted[index]
      }
    }
    sort()
    return instance.watch((tracker) => {
      void valueOf(instance.view(tracker))
      if (queued) return
      queued = true
      queueMicrotask(sort)
    })
  },
}

/** An Item: its key and its value, the property or else the attribute. */
const item: PartHooks = {
  options: (host) => ({ key: keyOf(host), value: valueOfItem(host) }),
  bind(_, __, { host, refresh }) {
    const observer = new MutationObserver(refresh)
    observer.observe(host, { attributes: true, attributeFilter: ['value'] })
    return () => observer.disconnect()
  },
}

/** A Handle or MoveButton: its key, the Item around it, and the author's own name for its button. */
const inItem: PartHooks = {
  options(host) {
    const item = host.parentElement?.closest(ITEM)
    const labels = authorLabels(host.firstElementChild ?? host)
    return {
      key: keyOf(host),
      inItem: Boolean(item),
      item: item ? valueOfItem(item) : undefined,
      itemDisabled: item ? Boolean((item as Props).disabled) : undefined,
      ...labels,
    }
  },
  bind(_, __, { host, refresh }) {
    const item = host.parentElement?.closest(ITEM)
    if (!item) return undefined
    const observer = new MutationObserver(refresh)
    observer.observe(item, { attributes: true, attributeFilter: ['value', 'disabled'] })
    return () => observer.disconnect()
  },
}

/** A MoveButton: an Item part whose `to` is its property, else its attribute. */
const moveButton: PartHooks = {
  options: (host) => ({
    ...inItem.options!(host),
    to: (host as Props).to ?? host.getAttribute('to') ?? undefined,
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

const parts: Elements<typeof sortableListPrimitive, typeof sortableListTags> = defineParts(
  sortableListPrimitive,
  sortableListTags,
  {
    formAssociated: true,
    form: listForm({
      main: 'input',
      write(view, input) {
        const options = view.options as SortableListOptions
        const { name, value } = getListboxHiddenInputs({
          value: valueOf(view),
          multiple: true,
          name: options.name,
          id: undefined,
          required: false,
          itemToStringValue: options.itemToStringValue,
        }).input
        const set = (key: string, next: string | undefined) =>
          next === undefined ? input.removeAttribute(key) : input.setAttribute(key, next)
        set('name', name)
        set('form', options.form)
        input.value = value
        input.disabled = options.disabled
        input.readOnly = options.readOnly
      },
      entries: (instance) =>
        multipleEntries(instance, valueOf, (own) => (own.options as SortableListOptions).name),
    }),
    parts: {
      root,
      list,
      item,
      handle: inItem,
      moveButton,
      instructions: fallbackText(
        ({ options }) => getSortableListInstructions(options as SortableListOptions) || null,
      ),
    },
  },
)

/**
 * A list whose order the reader changes by drag or by keyboard: `<hamur-sortable-list>` around a
 * `<hamur-sortable-list-list>` of `<hamur-sortable-list-item>`s, which it keeps in the order of
 * its `value`, each with its Handle and MoveButtons. Form-associated: the form gets one entry per
 * item under its `name`.
 */
export const SortableList = {
  Root: parts.Root,
  List: parts.List,
  Item: parts.Item,
  Handle: parts.Handle,
  MoveButton: parts.MoveButton,
}
