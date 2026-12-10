import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useMenuIndicatorPart, useMenuItemIdentity } from './parts'

export interface MenuItemIndicatorState {
  /** Whether the item is currently checked. */
  checked: boolean
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface MenuItemIndicatorProps extends PartProps<MenuItemIndicatorState> {
  /**
   * Whether to keep the HTML element in the DOM when the item is not checked.
   * @default false
   */
  keepMounted?: boolean | undefined
  [attribute: string]: any
}

/**
 * Indicates whether the checkbox item is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuCheckboxItemIndicator(props: MenuItemIndicatorProps): JSX.Element {
  return useMenuIndicatorPart('checkboxItemIndicator', props, useMenuItemIdentity('checkbox'))
}

/**
 * Indicates whether the radio item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRadioItemIndicator(props: MenuItemIndicatorProps): JSX.Element {
  return useMenuIndicatorPart('radioItemIndicator', props, useMenuItemIdentity('radio'))
}
