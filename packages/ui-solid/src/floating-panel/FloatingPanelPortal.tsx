import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DialogPortalProps } from '../dialog'
import { parts } from './FloatingPanelRoot'

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Floating Panel](https://base-ui.com/react/components/floating-panel)
 */
export function FloatingPanelPortal(props: DialogPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}
