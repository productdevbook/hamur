'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { usePart, useSelect } from '../../internals/primitive'
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext'
import { useNavigationMenuInstance } from '../root/NavigationMenuRoot'

const noTarget = () => () => {}

function NavigationMenuContentPart(props: NavigationMenuContent.Props) {
  const instance = useNavigationMenuInstance()
  const { value } = useNavigationMenuItemContext()
  const api = awakeApi(instance) as NavigationMenuRuntime | undefined
  const target = React.useSyncExternalStore(
    api ? api.subscribeViewport : noTarget,
    () => api?.viewportTarget() ?? null,
    () => null,
  )
  // The slot has no `present`: the kernel's presence would end the element's styles itself.
  const mounted = useSelect(instance, (state) => state.contentMounted.has(value))
  const element = usePart(instance, 'content', { ...props, partKey: value }, 'div')
  if (!mounted && !props.keepMounted) return null
  // A kept content renders in place, hidden, until a viewport it can move into exists.
  if (props.keepMounted && !target && !api?.viewportSeen()) return element
  return target ? ReactDOM.createPortal(element, target) : null
}

/**
 * A container for the content of the navigation menu item that is moved into the popup
 * when the item is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export const NavigationMenuContent =
  NavigationMenuContentPart as unknown as React.ForwardRefExoticComponent<
    Omit<NavigationMenuContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface NavigationMenuContentState {
  /**
   * If `true`, the component is open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * The direction of the activation.
   */
  activationDirection: 'left' | 'right' | 'up' | 'down' | null
}

export interface NavigationMenuContentProps extends BaseUIComponentProps<
  'div',
  NavigationMenuContentState
> {
  /**
   * Whether to keep the content mounted in the DOM while the popup is closed.
   * Ensures the content is present during server-side rendering for web crawlers.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace NavigationMenuContent {
  export type State = NavigationMenuContentState
  export type Props = NavigationMenuContentProps
}
