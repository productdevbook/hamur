'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { useSelectInstance } from '../root/useSelectInstance'
import { SelectItemContext } from './SelectItemContext'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * An individual option in the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectItem = React.memo(function SelectItem(
  props: SelectItem.Props & React.RefAttributes<HTMLElement>,
) {
  const row = useVirtualizerItem()
  const own = { ...row?.elementProps, ...props, partKey: React.useId(), index: row?.index }
  return (
    <SelectItemContext.Provider value={props.value ?? null}>
      {usePart(useSelectInstance(), 'item', own, 'div')}
    </SelectItemContext.Provider>
  )
})

export interface SelectItemState {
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

export interface SelectItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', SelectItemState>, 'id'> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this select item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Specifies the text label to use when the item is matched during keyboard text navigation.
   *
   * Defaults to the item text content if not provided.
   */
  label?: string | undefined
}

export namespace SelectItem {
  export type State = SelectItemState
  export type Props = SelectItemProps
}
