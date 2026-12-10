import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './DrawerRoot'

export interface DrawerContentProps extends PartProps<Record<string, never>> {
  [attribute: string]: any
}

/**
 * A container for the drawer contents. Pointer drags that start inside it do not swipe the
 * drawer, so text can be selected.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerContent(props: DrawerContentProps): JSX.Element {
  return createComponent(parts.Content, props as never)
}
