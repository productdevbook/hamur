import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'

export interface SelectListState {}

export interface SelectListProps extends PartProps<SelectListState> {
  [attribute: string]: any
}

/**
 * A container for the select items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectList(props: SelectListProps): JSX.Element {
  return createComponent(parts.List, props as never)
}
