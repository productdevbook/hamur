import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'

export interface SpotlightPortalState {}

export interface SpotlightPortalProps extends PartProps<SpotlightPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** A parent element to render the portal element into. */
  container?: any
  [attribute: string]: any
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 */
export function SpotlightPortal(props: SpotlightPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}
