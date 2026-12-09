'use client'
import * as React from 'react'
import type { GridListItemState } from '../item/GridListItem'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListItemPart } from '../root/GridListRoot'

/**
 * The one cell of a row: its text, description, indicator and controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemContent(
  props: GridListItemContent.Props & React.RefAttributes<HTMLDivElement>,
) {
  return useGridListItemPart('itemContent', props, 'div')
}

export interface GridListItemContentState extends GridListItemState {}

export interface GridListItemContentProps extends BaseUIComponentProps<
  'div',
  GridListItemContentState
> {}

export namespace GridListItemContent {
  export type State = GridListItemContentState
  export type Props = GridListItemContentProps
}
