'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListItemPart } from '../root/GridListRoot'

/**
 * A description of a row, read after its name.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemDescription(
  props: GridListItemDescription.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useGridListItemPart('itemDescription', props, 'span')
}

export interface GridListItemDescriptionState {}

export interface GridListItemDescriptionProps extends BaseUIComponentProps<
  'span',
  GridListItemDescriptionState
> {}

export namespace GridListItemDescription {
  export type State = GridListItemDescriptionState
  export type Props = GridListItemDescriptionProps
}
