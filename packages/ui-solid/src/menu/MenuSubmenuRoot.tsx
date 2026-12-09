import type { JSX } from '@solidjs/web'
import { parts, renderMenuRoot } from './MenuRoot'
import type { MenuRootProps } from './MenuRoot'
import type { MenuChangeEventDetails } from './context'

export interface MenuSubmenuRootProps extends Omit<
  MenuRootProps,
  'modal' | 'handle' | 'triggerId' | 'defaultTriggerId' | 'children' | 'onOpenChange'
> {
  /** Event handler called when the menu is opened or closed. */
  onOpenChange?: ((open: boolean, details: MenuChangeEventDetails) => void) | undefined
  /** The content of the submenu. */
  children?: JSX.Element
}

/**
 * Groups all parts of a submenu.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuSubmenuRoot(props: MenuSubmenuRootProps): JSX.Element {
  return renderMenuRoot(props, parts.Root, 'submenu')
}
