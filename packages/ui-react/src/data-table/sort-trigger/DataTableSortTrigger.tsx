'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useDataTableInstance, useDataTableKeyedPart } from '../root/DataTableRoot'
import { useDataTableColumnHeaderContext } from '../column-header/DataTableColumnHeaderContext'

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `DataTable.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSortTrigger(
  componentProps: DataTableSortTrigger.Props & React.RefAttributes<HTMLButtonElement>,
) {
  useDataTableInstance()
  const header = useDataTableColumnHeaderContext('SortTrigger')
  return useDataTableKeyedPart('sortTrigger', { ...componentProps, header }, 'button')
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
  extends NativeButtonProps, BaseUIComponentProps<'button', DataTableSortTriggerState> {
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
}

export namespace DataTableSortTrigger {
  export type State = DataTableSortTriggerState
  export type Props = DataTableSortTriggerProps
}
