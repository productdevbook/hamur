import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { useNavigationMenuItemContext } from './context'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuIconState {
  /** Whether the navigation menu is open and the item is active. */
  open: boolean
}

export interface NavigationMenuIconProps extends PartProps<NavigationMenuIconState> {
  [attribute: string]: any
}

/**
 * An icon that indicates that the trigger button opens a menu.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuIcon(props: NavigationMenuIconProps): JSX.Element {
  const { value } = useNavigationMenuItemContext()
  return usePart(
    useNavigationMenuInstance(),
    'icon',
    merge(props, {
      key: value,
      get children() {
        return props.children ?? '▼'
      },
    }) as never,
    'span',
  )
}
