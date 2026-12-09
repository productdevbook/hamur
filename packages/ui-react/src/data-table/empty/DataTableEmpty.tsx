'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableInstance, useDataTableKeyedPart } from '../root/DataTableRoot'
import { useDataTableSectionContext } from '../body/DataTableSectionContext'
import { DataTableRowContext } from '../row/DataTableRowContext'

/**
 * The row shown while the body has no rows; put a `DataTable.Cell` with `colSpan` inside.
 * It is not a grid row: arrows skip it, and its controls are reached by Tab. Renders nothing
 * otherwise. Place it inside `DataTable.Body`.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableEmpty(
  componentProps: DataTableEmpty.Props & React.RefAttributes<HTMLTableRowElement>,
) {
  useDataTableInstance()
  useDataTableSectionContext('Empty')
  const key = React.useId()
  const row = React.useMemo(
    () => ({
      key,
      section: 'body' as const,
      value: undefined,
      disabled: false,
      selectable: false,
      placeholder: true,
    }),
    [key],
  )
  return (
    <DataTableRowContext.Provider value={row}>
      {useDataTableKeyedPart('empty', componentProps, 'tr')}
    </DataTableRowContext.Provider>
  )
}

export interface DataTableEmptyState {}

export interface DataTableEmptyProps extends BaseUIComponentProps<'tr', DataTableEmptyState> {}

export namespace DataTableEmpty {
  export type State = DataTableEmptyState
  export type Props = DataTableEmptyProps
}
