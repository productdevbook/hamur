import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DrawerRoot'

export interface DrawerViewportState {
  /** Whether the drawer is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the drawer is nested within another drawer. */
  nested: boolean
  /** Whether the drawer has nested drawers open. */
  nestedDialogOpen: boolean
}

export interface DrawerViewportProps extends PartProps<DrawerViewportState> {
  [attribute: string]: any
}

/**
 * A positioning container for the drawer popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerViewport(props: DrawerViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
