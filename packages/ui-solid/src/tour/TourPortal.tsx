import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TourRoot'

export interface TourPortalProps extends PartProps<Record<string, never>> {
  /**
   * Whether to keep the portal mounted in the DOM while the tour is closed.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into. Step selectors are resolved in its root
   * node, a document or a shadow root.
   */
  container?: HTMLElement | ShadowRoot | { current: HTMLElement | ShadowRoot | null } | null
  children?: JSX.Element
  [attribute: string]: any
}

/**
 * A portal element that moves the tour's layers and popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourPortal(props: TourPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}

export namespace TourPortal {
  export type Props = TourPortalProps
}
