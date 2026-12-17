import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useTreegridColumnHeaderContext, useTreegridKeyedPart } from './context'

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `Treegrid.ColumnHeader`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSortIndicator(props: TreegridSortIndicatorProps): JSX.Element {
  const header = useTreegridColumnHeaderContext('SortIndicator')
  return useTreegridKeyedPart(
    'sortIndicator',
    merge(props, {
      get header() {
        return header()
      },
    }),
    'span',
  )
}

export interface TreegridSortIndicatorState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
}

export interface TreegridSortIndicatorProps
  extends
    PartProps<TreegridSortIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreegridSortIndicator {
  export type State = TreegridSortIndicatorState
  export type Props = TreegridSortIndicatorProps
}
