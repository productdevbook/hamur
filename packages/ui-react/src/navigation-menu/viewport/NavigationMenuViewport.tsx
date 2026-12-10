'use client'
import * as React from 'react'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useId } from '@hamur/ui-utils/useId'
import { NavigationMenuWithinContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

function NavigationMenuViewportPart(props: NavigationMenuViewport.Props) {
  const instance = useNavigationMenuInstance()
  const id = useId(props.id, 'base-ui')
  const positioned = React.useContext(NavigationMenuWithinContext) === 'positioner'
  // Without a positioner the viewport is inline, and the contents move into its inner element.
  const setTarget = React.useCallback(
    (element: HTMLDivElement | null) =>
      (awakeApi(instance) as NavigationMenuRuntime | undefined)?.setViewportTarget(element),
    [instance],
  )
  const children = positioned ? props.children : <div ref={setTarget}>{props.children}</div>
  return usePart(instance, 'viewport', { ...props, id, children } as never, 'div')
}

/**
 * The clipping viewport of the navigation menu's current content.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuViewport =
  NavigationMenuViewportPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuViewport.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface NavigationMenuViewportState {}

export interface NavigationMenuViewportProps extends BaseUIComponentProps<
  'div',
  NavigationMenuViewportState
> {}

export namespace NavigationMenuViewport {
  export type State = NavigationMenuViewportState
  export type Props = NavigationMenuViewportProps
}
