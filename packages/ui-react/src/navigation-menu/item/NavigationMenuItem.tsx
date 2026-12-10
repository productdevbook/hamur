'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useId } from '@hamur/ui-utils/useId'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'
import { NavigationMenuItemContext } from './NavigationMenuItemContext'

function NavigationMenuItemPart(props: NavigationMenuItem.Props) {
  const { value: valueProp, ...rest } = props
  const fallback = useId(undefined, 'base-ui')
  const value = valueProp ?? fallback
  const element = usePart(useNavigationMenuInstance(), 'item', { ...rest, partKey: value }, 'li')
  const context = React.useMemo(() => ({ value }), [value])
  return (
    <NavigationMenuItemContext.Provider value={context}>
      {element}
    </NavigationMenuItemContext.Provider>
  )
}

/**
 * An individual navigation menu item.
 * Renders a `<li>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuItem =
  NavigationMenuItemPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
  >

export interface NavigationMenuItemState {}

export interface NavigationMenuItemProps extends BaseUIComponentProps<
  'li',
  NavigationMenuItemState
> {
  /**
   * A unique value that identifies this navigation menu item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the navigation menu programmatically.
   */
  value?: any
}

export namespace NavigationMenuItem {
  export type State = NavigationMenuItemState
  export type Props = NavigationMenuItemProps
}
