import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import {
  useDataTableColumnHeaderContext,
  useDataTableInstance,
  useDataTableKeyedPart,
} from './context'

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `DataTable.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSortTrigger(props: DataTableSortTriggerProps): JSX.Element {
  useDataTableInstance()
  const header = useDataTableColumnHeaderContext('SortTrigger')
  return useDataTableKeyedPart(
    'sortTrigger',
    merge(props, {
      get header() {
        return header()
      },
    }),
    'button',
  )
}

export interface DataTableSortTriggerState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface DataTableSortTriggerProps
  extends
    PartProps<DataTableSortTriggerState>,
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

export namespace DataTableSortTrigger {
  export type State = DataTableSortTriggerState
  export type Props = DataTableSortTriggerProps
}
