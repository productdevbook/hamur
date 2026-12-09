'use client'
import type * as React from 'react'
import { ComboboxItem } from '../../combobox/item/ComboboxItem'
import { spotlightCommandPart } from '../popup/spotlightCommandPart'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'

/**
 * A command in the list. A press (a click, a tap, or <kbd>Enter</kbd> while it is highlighted)
 * runs its `onClick`, then closes the spotlight.
 * Renders a `<div>` element.
 */
export const SpotlightItem = spotlightCommandPart(ComboboxItem) as unknown as SpotlightItem

export interface SpotlightItem {
  (componentProps: SpotlightItemProps & React.RefAttributes<HTMLDivElement>): React.JSX.Element
}

export interface SpotlightItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
}

export interface SpotlightItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', SpotlightItemState>, 'id'> {
  children?: React.ReactNode
  /**
   * A click handler that runs the command.
   * It fires when clicking the item with the pointer, as well as when pressing `Enter` with the keyboard if the item is highlighted when the `Input` or `List` element has focus.
   */
  onClick?: BaseUIComponentProps<'div', SpotlightItemState>['onClick'] | undefined
  /**
   * Whether pressing the item closes the spotlight, with the reason `'item-press'`.
   * @default true
   */
  closeOnClick?: boolean | undefined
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

export namespace SpotlightItem {
  export type State = SpotlightItemState
  export type Props = SpotlightItemProps
}
