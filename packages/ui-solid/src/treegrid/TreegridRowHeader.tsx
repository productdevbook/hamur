import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreegridCellPart } from './context'
import type { TreegridCellState } from './TreegridCell'

/**
 * The cell that names its row and holds its toggle and checkbox. Sets `--treegrid-row-level` to
 * the row's level, for its indentation.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowHeader(props: TreegridRowHeaderProps): JSX.Element {
  return useTreegridCellPart('rowHeader', 'RowHeader', props, 'th')
}

export interface TreegridRowHeaderState extends TreegridCellState {
  /**
   * The row's level in the tree, from 1.
   */
  level: number
}

export interface TreegridRowHeaderProps
  extends
    PartProps<TreegridRowHeaderState>,
    Omit<
      JSX.ThHTMLAttributes<HTMLTableCellElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  id?: string | undefined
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
