import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './MenuRoot'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'

export interface MenuPositionerState {
  /** Whether the menu is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
  /** Whether the component is nested. */
  nested: boolean
  /** The instant type of the menu. */
  instant: string | undefined
}

export interface MenuPositionerProps
  extends PartProps<MenuPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPositioner(props: MenuPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
