'use client'
import * as React from 'react'
import type { DataTableRowPart } from '@hamur/ui-dom/data-table-primitive'

/** The Row (or the Empty row) the parts inside it are placed in. */
export const DataTableRowContext = React.createContext<DataTableRowPart | undefined>(undefined)

export function useDataTableRowContext(part: string) {
  const context = React.useContext(DataTableRowContext)
  if (context === undefined) {
    throw new Error(
      `Base UI: DataTableRowContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Row>.',
    )
  }
  return context
}
