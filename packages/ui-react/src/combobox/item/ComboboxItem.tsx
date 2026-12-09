'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { ComboboxRowContext } from '../row/ComboboxRowContext'
import { ComboboxItemContext } from './ComboboxItemContext'

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export const ComboboxItem = React.memo(function ComboboxItem(
  props: ComboboxItem.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useComboboxInstance()
  const row = useVirtualizerItem()
  const isRow = React.useContext(ComboboxRowContext)
  const value = props.value ?? null
  const own = {
    ...row?.elementProps,
    ...props,
    partKey: React.useId(),
    index: props.index ?? row?.index,
    isRow,
  }
  const context = React.useMemo(() => ({ value }), [value])
  return (
    <ComboboxItemContext.Provider value={context}>
      {usePart(instance, 'item', own, 'div')}
    </ComboboxItemContext.Provider>
  )
})

export interface ComboboxItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface ComboboxItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', ComboboxItemState>, 'id'> {
  children?: React.ReactNode
  /**
   * An optional click handler for the item when selected.
   * It fires when clicking the item with the pointer, as well as when pressing `Enter` with the keyboard if the item is highlighted when the `Input` or `List` element has focus.
   */
  onClick?: BaseUIComponentProps<'div', ComboboxItemState>['onClick'] | undefined
  /**
   * The index of the item in the list. Improves performance when specified by avoiding the need to calculate the index automatically from the DOM.
   */
  index?: number | undefined
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ComboboxItem {
  export type State = ComboboxItemState
  export type Props = ComboboxItemProps
}
