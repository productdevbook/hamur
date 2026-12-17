import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreegridCellPart } from './context'

/**
 * A data cell of a row: a `gridcell` that takes focus, or whose single control does.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridCell(props: TreegridCellProps): JSX.Element {
  return useTreegridCellPart('cell', 'Cell', props, 'td')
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

export interface TreegridCellProps
  extends
    PartProps<TreegridCellState>,
    Omit<JSX.TdHTMLAttributes<HTMLTableCellElement>, 'class' | 'style' | 'ref' | 'children'> {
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
