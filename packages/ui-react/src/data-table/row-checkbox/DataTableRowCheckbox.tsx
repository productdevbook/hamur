'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableCellPart, useDataTableInstance } from '../root/DataTableRoot'
import { useDataTableRowContext } from '../row/DataTableRowContext'
import { DataTableCheckboxContext } from '../checkbox-indicator/DataTableCheckboxContext'

/**
 * The checkbox that selects its row. Named "Select" plus the row's `DataTable.RowHeader`.
 * A press or Space toggles the row; with Shift it selects the range from the last toggled row.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRowCheckbox(
  componentProps: DataTableRowCheckbox.Props & React.RefAttributes<HTMLSpanElement>,
) {
  useDataTableInstance()
  const row = useDataTableRowContext('RowCheckbox')
  const disabled = componentProps.disabled ?? false
  const checkbox = React.useMemo(() => ({ kind: 'row' as const, row, disabled }), [row, disabled])
  return (
    <DataTableCheckboxContext.Provider value={checkbox}>
      {useDataTableCellPart('rowCheckbox', 'RowCheckbox', componentProps, 'span', row)}
    </DataTableCheckboxContext.Provider>
  )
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

export interface DataTableRowCheckboxProps extends BaseUIComponentProps<
  'span',
  DataTableRowCheckboxState
> {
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
