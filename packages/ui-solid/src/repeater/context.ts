import { repeaterPrimitive } from '@hamur/ui-dom/repeater'
import { createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { RepeaterRow } from '@hamur/ui-core'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing Repeater.Root. */
export const useRepeaterInstance = () => useRootInstance(repeaterPrimitive, 'Repeater')

const viewed = new WeakMap<object, () => unknown>()

/** An item as the function child gets it: an object's properties stay those of its row. */
export function viewItem(read: () => RepeaterRow): unknown {
  const item = () => read().item as unknown
  const first = untrack(item)
  if (typeof first !== 'object' || first === null) return first
  const view = merge(item as () => object)
  viewed.set(view, item)
  return view
}

/** The item of the value that `viewItem` gave, or the value itself. */
export const readItem = (value: unknown) => {
  const item = viewed.get(value as object)
  return item ? item() : value
}

const itemContext = createPartContext<{ readonly value: () => unknown }>(
  'Base UI: RepeaterItemContext is missing.',
)

export const RepeaterItemContextProvider = itemContext.Context

/** A part of an Item (Handle, MoveButton, Remove): the Item's value, or none outside one. */
export function useRepeaterItemPart(slot: string, props: object, tag: string): JSX.Element {
  const instance = useRepeaterInstance()
  const item = itemContext.useOptional()
  return usePart(
    instance,
    slot,
    merge(props, {
      key: createUniqueId(),
      get item() {
        return item?.value()
      },
      get inItem() {
        return item !== null
      },
    }) as UsePartProps,
    tag,
  )
}
