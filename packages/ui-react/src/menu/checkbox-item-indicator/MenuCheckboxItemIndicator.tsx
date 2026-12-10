'use client'
import type * as React from 'react'
import { useMenuCheckboxItemContext } from '../checkbox-item/MenuCheckboxItemContext'
import { useMenuIndicatorPart } from '../item/useMenuItemPart'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

function MenuCheckboxItemIndicatorPart(
  props: MenuCheckboxItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useMenuIndicatorPart('checkboxItemIndicator', props, useMenuCheckboxItemContext())
}

/**
 * Indicates whether the checkbox item is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuCheckboxItemIndicator =
  MenuCheckboxItemIndicatorPart as unknown as React.ForwardRefExoticComponent<
    Omit<MenuCheckboxItemIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export interface MenuCheckboxItemIndicatorProps extends BaseUIComponentProps<
  'span',
  MenuCheckboxItemIndicatorState
> {
  /**
   * Whether to keep the HTML element in the DOM when the checkbox item is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface MenuCheckboxItemIndicatorState {
  /**
   * Whether the checkbox item is currently ticked.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace MenuCheckboxItemIndicator {
  export type Props = MenuCheckboxItemIndicatorProps
  export type State = MenuCheckboxItemIndicatorState
}
