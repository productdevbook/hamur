import { sortableListPrimitive } from '@hamur/ui-dom/sortable-list'
import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { createPartContext } from '../internals/context'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

/** The instance of the enclosing SortableList.Root. */
export const useSortableListInstance = () => useRootInstance(sortableListPrimitive, 'SortableList')

/** What an Item gives the Handle and the MoveButtons inside it, as accessors. */
export interface SortableListItemContext {
  readonly value: () => unknown
  /** The Item's own `disabled`. */
  readonly disabled: () => boolean
}

const itemContext = createPartContext<SortableListItemContext>(
  'Base UI: SortableListItemContext is missing.',
)

export const SortableListItemContextProvider = itemContext.Context

/** A part of an Item (Handle, MoveButton): the Item's value, or none outside one. */
export function useSortableListItemPart(slot: string, props: object, tag: string): JSX.Element {
  const instance = useSortableListInstance()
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
      get itemDisabled() {
        return item?.disabled()
      },
    }) as UsePartProps,
    tag,
  )
}
