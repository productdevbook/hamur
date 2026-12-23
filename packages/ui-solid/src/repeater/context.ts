import { repeaterPrimitive } from '@hamur/ui-dom/repeater'
import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing Repeater.Root. */
export const useRepeaterInstance = () => useRootInstance(repeaterPrimitive, 'Repeater')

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
