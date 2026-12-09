import { overflowListPrimitive, overflowListTags } from '@hamur/ui-dom/overflow-list'
import type { OverflowListApi } from '@hamur/ui-dom/overflow-list'
import { afterCommit } from '../internals/commit'
import { defineParts } from '../internals/primitive'

type Callback = (value: unknown, details: unknown) => void

/** The `onHiddenItemsChange` property, then a `hiddenitemschange` event, as each change of a key. */
const notifiers = new WeakMap<HTMLElement, Callback>()
const notifierOf = (host: HTMLElement) => {
  let notify = notifiers.get(host)
  if (!notify) {
    notify = (value, details) => {
      ;(host as { onHiddenItemsChange?: Callback }).onHiddenItemsChange?.(value, details)
      host.dispatchEvent(
        new CustomEvent('hiddenitemschange', { detail: { value, details }, composed: true }),
      )
    }
    notifiers.set(host, notify)
  }
  return notify
}

const parts = defineParts(overflowListPrimitive, overflowListTags, {
  parts: {
    // The controller checks the row after every change of the Root.
    root: {
      options: (host) => ({ onHiddenItemsChange: notifierOf(host) }),
      bind: (element, instance) =>
        afterCommit(
          element,
          instance,
          () => (instance.api as unknown as OverflowListApi).afterRender(),
          ['snapshot'],
        ),
    },
    // An Item's key is its element; its `value` the property, else the attribute.
    item: {
      options: (host) => ({
        key: host,
        value: (host as { value?: string }).value ?? host.getAttribute('value') ?? undefined,
      }),
    },
  },
})

/** A row that hides the Items that do not fit behind an Indicator: `<hamur-overflow-list>` and its parts. */
export const OverflowList = { Root: parts.Root, Item: parts.Item, Indicator: parts.Indicator }
