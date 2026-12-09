import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './MenuRoot'

export interface MenuArrowState {
  /** Whether the menu is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface MenuArrowProps extends PartProps<MenuArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the menu anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuArrow(props: MenuArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
