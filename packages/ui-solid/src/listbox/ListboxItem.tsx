import { createComponent, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import { ListboxItemContextProvider, useListboxInstance } from './context'

/**
 * An individual option in the listbox.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxItem(props: ListboxItemProps): JSX.Element {
  const instance = useListboxInstance()
  const row = useVirtualizerItem()
  const own = merge(untrack(() => row?.elementProps) ?? {}, props, {
    key: createUniqueId(),
    get index() {
      return props.index ?? row?.index
    },
  })
  return createComponent(ListboxItemContextProvider, {
    value: () => props.value ?? null,
    get children() {
      return usePart(instance, 'item', own as UsePartProps, 'div')
    },
  })
}

export interface ListboxItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is selected. */
  selected: boolean
  /** Whether the item is highlighted (it holds focus). */
  highlighted: boolean
}

export interface ListboxItemProps
  extends
    PartProps<ListboxItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * A unique value that identifies this item. Compared with the listbox value.
   * @default null
   */
  value?: any
  /** Overrides the text that typeahead matches. By default the item's text content. */
  label?: string | undefined
  /**
   * The zero-based position of the item in the full list. Set it when only some items are
   * rendered (a virtualized list): it becomes `aria-posinset` and tells the listbox which item
   * this is. Without it a virtualized list finds the position by value in `items`.
   */
  index?: number | undefined
  /** The size of the full list, for `aria-setsize`. A virtualized list takes it from `items`. */
  count?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ListboxItem {
  export type State = ListboxItemState
  export type Props = ListboxItemProps
}
