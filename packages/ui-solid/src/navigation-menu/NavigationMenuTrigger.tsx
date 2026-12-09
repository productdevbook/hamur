import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { useNavigationMenuItemContext } from './context'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuTriggerState {
  /** If `true`, the popup is open and the item is active. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface NavigationMenuTriggerProps extends PartProps<NavigationMenuTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * Opens the navigation menu popup when hovered or clicked, revealing the
 * associated content.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuTrigger(props: NavigationMenuTriggerProps): JSX.Element {
  const { value } = useNavigationMenuItemContext()
  return usePart(
    useNavigationMenuInstance(),
    'trigger',
    merge(props, { key: value }) as never,
    'button',
  )
}
