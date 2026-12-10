'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListItemPart } from '../root/GridListRoot'

/**
 * The text of a row: it names the row, and typeahead matches it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemText(
  props: GridListItemText.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useGridListItemPart('itemText', props, 'span')
}

export interface GridListItemTextState {}

export interface GridListItemTextProps extends BaseUIComponentProps<
  'span',
  GridListItemTextState
> {}

export namespace GridListItemText {
  export type State = GridListItemTextState
  export type Props = GridListItemTextProps
}
