import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TooltipRoot'

export interface TooltipPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the tooltip is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
  children?: JSX.Element
  [attribute: string]: any
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function TooltipPortal(props: TooltipPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}
