import { createComponent, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './SelectRoot'
import { SelectItemContext } from './store'

export interface SelectItemTextState {}

export interface SelectItemTextProps extends PartProps<SelectItemTextState> {
  [attribute: string]: any
}

/**
 * A text label of the select item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItemText(props: SelectItemTextProps): JSX.Element {
  if (useContext(SelectItemContext) == null) {
    throw new Error(
      'Base UI: SelectItemContext is missing. SelectItem parts must be placed within <Select.Item>.',
    )
  }
  return createComponent(parts.ItemText, props as never)
}
