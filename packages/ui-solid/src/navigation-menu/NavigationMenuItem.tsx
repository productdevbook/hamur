import { createComponent, createUniqueId, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { NavigationMenuItemContext } from './context'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuItemState {}

export interface NavigationMenuItemProps extends PartProps<NavigationMenuItemState> {
  /**
   * A unique value that identifies this navigation menu item. If no value is provided, a unique
   * ID will be generated automatically. Use when controlling the navigation menu
   * programmatically.
   */
  value?: any
  [attribute: string]: any
}

/**
 * An individual navigation menu item.
 * Renders a `<li>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuItem(props: NavigationMenuItemProps): JSX.Element {
  const instance = useNavigationMenuInstance()
  const generated = `base-ui-${createUniqueId()}`
  const value = untrack(() => props.value) ?? generated
  return createComponent(NavigationMenuItemContext, {
    value: { value },
    get children() {
      return usePart(instance, 'item', merge(omit(props, 'value'), { key: value }) as never, 'li')
    },
  })
}
