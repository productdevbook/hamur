import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DrawerRoot'

export interface DrawerBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface DrawerBackdropProps extends PartProps<DrawerBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerBackdrop(props: DrawerBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
