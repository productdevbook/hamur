import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogCloseProps } from '../dialog/DialogClose'
import type { DialogDescriptionProps, DialogTitleProps } from '../dialog/DialogLabel'
import type { DialogPortalProps } from '../dialog/DialogPortal'
import type { DialogTriggerProps } from '../dialog/DialogTrigger'
import { parts } from './DrawerRoot'

/**
 * A button that opens the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerTrigger<Payload = unknown>(props: DialogTriggerProps<Payload>): JSX.Element {
  return createComponent(parts.Trigger, props as never)
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerPortal(props: DialogPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}

/**
 * A title that labels the drawer.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerTitle(props: DialogTitleProps): JSX.Element {
  return createComponent(parts.Title, props as never)
}

/**
 * A paragraph with additional information about the drawer.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerDescription(props: DialogDescriptionProps): JSX.Element {
  return createComponent(parts.Description, props as never)
}

/**
 * A button that closes the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function DrawerClose(props: DialogCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}
