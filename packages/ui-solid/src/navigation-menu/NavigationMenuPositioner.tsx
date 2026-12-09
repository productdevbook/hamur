import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { usePart } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { Within } from '../internals/primitive-popup'
import { useFloatingParentNodeId } from '../internals/popups/tree'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'
import { useNavigationMenuInstance } from './NavigationMenuRoot'

export interface NavigationMenuPositionerState {
  /** Whether the navigation menu is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
  /** Whether CSS transitions should be disabled. */
  instant: boolean
}

export interface NavigationMenuPositionerProps
  extends PartProps<NavigationMenuPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the navigation menu against the currently active trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuPositioner(props: NavigationMenuPositionerProps): JSX.Element {
  const instance = useNavigationMenuInstance()
  const nodeId = useFloatingParentNodeId() ?? undefined
  return usePart(
    instance,
    'positioner',
    merge(props, {
      nodeId,
      get children() {
        return createComponent(Within, {
          value: 'positioner',
          get children() {
            return props.children as JSX.Element
          },
        })
      },
    }) as never,
    'div',
  )
}
