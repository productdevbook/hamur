import type { JSX } from '@solidjs/web'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuLinkState {
  /** Whether the link is the currently active page. */
  active: boolean
}

export interface NavigationMenuLinkProps extends PartProps<NavigationMenuLinkState> {
  /**
   * Whether the link is the currently active page.
   * @default false
   */
  active?: boolean | undefined
  /**
   * Whether to close the navigation menu when the link is clicked.
   * @default false
   */
  closeOnClick?: boolean | undefined
  [attribute: string]: any
}

/**
 * A link in the navigation menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuLink(props: NavigationMenuLinkProps): JSX.Element {
  return usePart(useNavigationMenuInstance(), 'link', props as never, 'a')
}
