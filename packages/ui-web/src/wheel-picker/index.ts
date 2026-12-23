import {
  getWheelPickerItemLabel,
  wheelPickerColumnPrimitive,
  wheelPickerColumnTags,
  wheelPickerPrimitive,
  wheelPickerTags,
} from '@hamur/ui-dom/wheel-picker'
import type { WheelPickerColumnOptions } from '@hamur/ui-dom/wheel-picker'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { instanceOf, keyOf, provideInstance } from '../internals/composite'
import { authored, reconcile } from '../internals/generated'
import { ELEMENT_PREFIX } from '../internals/prefix'
import { defineParts } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { valueKey } from '../internals/template'

const ITEM = `${ELEMENT_PREFIX}-wheel-picker-item`

type ColumnElement = HTMLElement & { items?: readonly unknown[] }
type ItemElement = HTMLElement & { value?: unknown }

const valueOf = (item: Element) =>
  (item as ItemElement).value ?? item.getAttribute('value') ?? item.textContent!.trim()

/** The `items` property, else the values of the Items the author wrote. */
const itemsOf = (column: Element) =>
  (column as ColumnElement).items ?? [...column.querySelectorAll(`:scope > ${ITEM}`)].map(valueOf)

/** An Item per entry while the author wrote none. */
function renderItems(host: HTMLElement, instance: AnyInstance) {
  const render = () => {
    if (authored(host)) return
    const { items } = instance.options as unknown as WheelPickerColumnOptions
    reconcile(host, ITEM, 'value', items, valueKey)
  }
  render()
  return instance.watch((tracker) => {
    void (instance.view(tracker).options as unknown as WheelPickerColumnOptions).items
    queueMicrotask(render)
  })
}

/** The hidden input of a Column with a `name`, as its next sibling. */
function renderInput(
  host: HTMLElement,
  instance: AnyInstance,
  bind: (input: HTMLInputElement) => () => void,
) {
  let input: HTMLInputElement | null = null
  let unbind: (() => void) | undefined
  const remove = () => {
    unbind?.()
    unbind = undefined
    input?.remove()
    input = null
  }
  const render = () => {
    const { name } = instance.options as unknown as WheelPickerColumnOptions
    if (!name || !host.isConnected) return remove()
    if (input) return
    const next = host.nextElementSibling
    input =
      next instanceof HTMLInputElement && next.type === 'hidden' && next.name === name
        ? next
        : host.ownerDocument.createElement('input')
    if (input !== next) host.after(input)
    unbind = bind(input)
  }
  render()
  const stop = instance.watch((tracker) => {
    void (instance.view(tracker).options as unknown as WheelPickerColumnOptions).name
    queueMicrotask(render)
  })
  return () => {
    stop()
    remove()
  }
}

const column: PartHooks = {
  // A value option is no attribute of the renderer's: `default-value` is read here, for HTML alone.
  options(host) {
    const initial = host.getAttribute('default-value')
    return {
      root: instanceOf(host, 'wheel-picker'),
      items: itemsOf(host),
      ...(initial !== null && { defaultValue: initial }),
    }
  },
  bind(element, instance, { host, refresh, bindPart }) {
    const observer = new MutationObserver(() => {
      if (!(host as ColumnElement).items) refresh()
    })
    observer.observe(element, { childList: true })
    const stopItems = renderItems(element, instance)
    const stopInput = renderInput(element, instance, (input) => bindPart('hiddenInput', input, {}))
    return () => {
      observer.disconnect()
      stopItems()
      stopInput()
    }
  },
}

const item: PartHooks = {
  options: (host) => ({ key: keyOf(host), value: valueOf(host) }),
  bind(_, instance, { host, refresh }) {
    if (!host.hasAttribute('data-generated')) return
    refresh()
    const label = getWheelPickerItemLabel(
      instance.options as unknown as WheelPickerColumnOptions,
      (host as ItemElement).value,
    )
    if (host.textContent !== label) host.textContent = label
  },
}

// The root is defined first: a column reads its root's instance when it upgrades.
const root = defineParts(wheelPickerPrimitive, wheelPickerTags, {
  parts: {
    root: { bind: (_, instance, { host }) => provideInstance(host, instance) },
    columnLabel: { options: (host) => ({ key: keyOf(host) }) },
  },
})

// A Column is an instance of its own; its Items are named as the Root's parts.
const columnParts = defineParts(
  wheelPickerColumnPrimitive,
  { root: wheelPickerColumnTags.root, item: wheelPickerColumnTags.item },
  {
    names: {
      root: `${ELEMENT_PREFIX}-wheel-picker-column`,
      parts: `${ELEMENT_PREFIX}-wheel-picker`,
    },
    parts: { root: column, item },
  },
)

/**
 * Columns that scroll to choose a value: `<hamur-wheel-picker>` around
 * `<hamur-wheel-picker-column>`s. Give a column its `items`, or write its
 * `<hamur-wheel-picker-item>`s yourself. Give the column and its items `display: block`.
 */
export const WheelPicker = {
  Root: root.Root,
  ColumnLabel: root.ColumnLabel,
  Column: columnParts.Root,
  Item: columnParts.Item,
  Indicator: root.Indicator,
}
