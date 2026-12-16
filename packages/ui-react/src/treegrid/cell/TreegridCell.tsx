'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridCellPart } from '../root/TreegridRoot'

/**
 * A data cell of a row: a `gridcell` that takes focus, or whose single control does.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCell(
  componentProps: TreegridCell.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  return useTreegridCellPart('cell', 'Cell', componentProps, 'td')
}

export interface TreegridCellState {
  /**
   * Whether the cell's row is selected.
   */
  selected: boolean
  /**
   * Whether the cell's row is disabled.
   */
  disabled: boolean
  /**
   * Whether focus is on the cell or inside it.
   */
  highlighted: boolean
}

export interface TreegridCellProps extends BaseUIComponentProps<'td', TreegridCellState> {
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export namespace TreegridCell {
  export type State = TreegridCellState
  export type Props = TreegridCellProps
}
