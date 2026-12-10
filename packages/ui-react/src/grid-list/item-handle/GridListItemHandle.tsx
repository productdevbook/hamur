'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useGridListItemPart } from '../root/GridListRoot'

/**
 * The part of a row a drag starts from. While it is mounted, the rest of the row does not
 * start a drag.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemHandle(
  props: GridListItemHandle.Props & React.RefAttributes<HTMLSpanElement>,
) {
  return useGridListItemPart('itemHandle', props, 'span')
}

export interface GridListItemHandleState {
  /**
   * Whether the row is being dragged.
   */
  dragging: boolean
  /**
   * Whether the row is disabled.
   */
  disabled: boolean
}

export interface GridListItemHandleProps extends BaseUIComponentProps<
  'span',
  GridListItemHandleState
> {
  children?: React.ReactNode
}

export namespace GridListItemHandle {
  export type State = GridListItemHandleState
  export type Props = GridListItemHandleProps
}
