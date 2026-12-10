'use client'
import type * as React from 'react'
import { useMenuRadioItemContext } from '../radio-item/MenuRadioItemContext'
import { useMenuIndicatorPart } from '../item/useMenuItemPart'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

function MenuRadioItemIndicatorPart(
  props: MenuRadioItemIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useMenuIndicatorPart('radioItemIndicator', props, useMenuRadioItemContext())
}

/**
 * Indicates whether the radio item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export const MenuRadioItemIndicator =
  MenuRadioItemIndicatorPart as unknown as React.ForwardRefExoticComponent<
    Omit<MenuRadioItemIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export interface MenuRadioItemIndicatorProps extends BaseUIComponentProps<
  'span',
  MenuRadioItemIndicatorState
> {
  /**
   * Whether to keep the HTML element in the DOM when the radio item is inactive.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface MenuRadioItemIndicatorState {
  /**
   * Whether the radio item is currently selected.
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

export namespace MenuRadioItemIndicator {
  export type Props = MenuRadioItemIndicatorProps
  export type State = MenuRadioItemIndicatorState
}
