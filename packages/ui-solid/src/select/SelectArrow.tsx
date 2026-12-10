import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectArrowState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the arrow cannot be centered on the anchor. */
  uncentered: boolean
}

export interface SelectArrowProps extends PartProps<SelectArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the select popup anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectArrow(props: SelectArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
