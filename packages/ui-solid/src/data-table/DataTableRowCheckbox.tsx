import { createComponent, createMemo } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import {
  DataTableCheckboxContextProvider,
  useDataTableCellPart,
  useDataTableRowContext,
} from './context'

/**
 * The checkbox that selects its row. Named "Select" plus the row's `DataTable.RowHeader`.
 * A press or Space toggles the row; with Shift it selects the range from the last toggled row.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRowCheckbox(props: DataTableRowCheckboxProps): JSX.Element {
  const row = useDataTableRowContext('RowCheckbox')
  const checkbox = createMemo(() => ({
    kind: 'row' as const,
    row: row(),
    disabled: props.disabled ?? false,
  }))
  return createComponent(DataTableCheckboxContextProvider, {
    value: checkbox,
    get children() {
      return useDataTableCellPart('rowCheckbox', 'RowCheckbox', props, 'span', undefined, row)
    },
  })
}

export interface DataTableCheckboxState {
  /**
   * Whether the checkbox is ticked.
   */
  checked: boolean
  /**
   * Whether some but not all rows are selected (the select-all checkbox only).
   */
  indeterminate: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface DataTableRowCheckboxState extends DataTableCheckboxState {}

export interface DataTableRowCheckboxProps
  extends
    PartProps<DataTableRowCheckboxState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace DataTableRowCheckbox {
  export type State = DataTableRowCheckboxState
  export type Props = DataTableRowCheckboxProps
}
