'use client'
import type * as React from 'react'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

const CAPTURED = ['MouseDown', 'PointerDown', 'MouseUp', 'TouchEnd', 'TouchMove', 'Click']

function NavigationMenuListPart(props: NavigationMenuList.Props) {
  const instance = useNavigationMenuInstance()
  // The list's dismiss handlers run in the capture phase, which a slot's events do not.
  const own: Record<string, unknown> = { ...props }
  for (const name of CAPTURED) {
    const key = `on${name}Capture`
    const author = own[key] as ((event: React.SyntheticEvent) => void) | undefined
    own[key] = (event: React.SyntheticEvent) => {
      ;(awakeApi(instance) as NavigationMenuRuntime | undefined)?.listCapture(
        name.toLowerCase(),
        event.nativeEvent,
      )
      author?.(event)
    }
  }
  return usePart(instance, 'list', own, 'ul')
}

/**
 * Contains a list of navigation menu items.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuList =
  NavigationMenuListPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
  >

export interface NavigationMenuListState {
  /**
   * If `true`, the popup is open.
   */
  open: boolean
}

export interface NavigationMenuListProps extends BaseUIComponentProps<
  'ul',
  NavigationMenuListState
> {}

export namespace NavigationMenuList {
  export type State = NavigationMenuListState
  export type Props = NavigationMenuListProps
}
