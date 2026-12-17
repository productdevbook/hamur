'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridCellPart } from '../root/TreegridRoot'
import type { TreegridCellState } from '../cell/TreegridCell'

/**
 * The cell that names its row and holds its toggle and checkbox. Sets `--treegrid-row-level` to
 * the row's level, for its indentation.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowHeader(
  componentProps: TreegridRowHeader.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  return useTreegridCellPart('rowHeader', 'RowHeader', componentProps, 'th')
}

export interface TreegridRowHeaderState extends TreegridCellState {
  /**
   * The row's level in the tree, from 1.
   */
  level: number
}

export interface TreegridRowHeaderProps extends BaseUIComponentProps<'th', TreegridRowHeaderState> {
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export namespace TreegridRowHeader {
  export type State = TreegridRowHeaderState
  export type Props = TreegridRowHeaderProps
}
