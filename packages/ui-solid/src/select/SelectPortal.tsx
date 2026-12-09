import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectPortalState {}

export interface SelectPortalProps extends PartProps<SelectPortalState> {
  /** A parent element to render the portal element into. */
  container?: any
  children?: JSX.Element
  [attribute: string]: any
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectPortal(props: SelectPortalProps): JSX.Element {
  return createComponent(parts.Portal, props as never)
}
