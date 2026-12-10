'use client'
import * as React from 'react'
import type { DataTableHeaderPart } from '@hamur/ui-dom/data-table-primitive'

/** The ColumnHeader its SortTrigger and SortIndicator are placed in. */
export const DataTableColumnHeaderContext = React.createContext<DataTableHeaderPart | undefined>(
  undefined,
)

export function useDataTableColumnHeaderContext(part: string) {
  const context = React.useContext(DataTableColumnHeaderContext)
  if (context === undefined) {
    throw new Error(
      `Base UI: DataTableColumnHeaderContext is missing. <DataTable.${part}> must be placed ` +
        'within <DataTable.ColumnHeader>.',
    )
  }
  return context
}
