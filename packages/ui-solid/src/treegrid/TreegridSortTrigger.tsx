import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import {
  useTreegridColumnHeaderContext,
  useTreegridInstance,
  useTreegridKeyedPart,
} from './context'

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `Treegrid.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSortTrigger(props: TreegridSortTriggerProps): JSX.Element {
  useTreegridInstance()
  const header = useTreegridColumnHeaderContext('SortTrigger')
  return useTreegridKeyedPart(
    'sortTrigger',
    merge(props, {
      get header() {
        return header()
      },
    }),
    'button',
  )
}

export interface TreegridSortTriggerState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TreegridSortTriggerProps
  extends
    PartProps<TreegridSortTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The direction a press sorts an unsorted column in.
   * @default 'ascending'
   */
  firstDirection?: DataTableSortDirection | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace TreegridSortTrigger {
  export type State = TreegridSortTriggerState
  export type Props = TreegridSortTriggerProps
}
