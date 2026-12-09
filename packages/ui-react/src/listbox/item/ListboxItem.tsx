'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useListboxInstance } from '../root/ListboxRoot'
import { ListboxItemContext } from './ListboxItemContext'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * An individual option in the listbox.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxItem = React.memo(function ListboxItem(
  props: ListboxItem.Props & React.RefAttributes<HTMLElement>,
) {
  const instance = useListboxInstance()
  const row = useVirtualizerItem()
  const own = { ...props, partKey: React.useId(), index: props.index ?? row?.index }
  return (
    <ListboxItemContext.Provider value={props.value ?? null}>
      {usePart(instance, 'item', own, 'div')}
    </ListboxItemContext.Provider>
  )
})

export interface ListboxItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is highlighted (it holds focus).
   */
  highlighted: boolean
}

export interface ListboxItemProps extends BaseUIComponentProps<'div', ListboxItemState> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this item. Compared with the listbox value.
   * @default null
   */
  value?: any
  /**
   * Overrides the text that typeahead matches. By default the item's text content.
   */
  label?: string | undefined
  /**
   * The zero-based position of the item in the full list. Set it when only some items are
   * rendered (a virtualized list): it becomes `aria-posinset` and tells the listbox which item
   * this is. Without it a virtualized list finds the position by value in `items`.
   */
  index?: number | undefined
  /**
   * The size of the full list, for `aria-setsize`. A virtualized list takes it from `items`.
   */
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
