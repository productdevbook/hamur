'use client'
import * as React from 'react'
import type { DataTableCheckboxPart } from '@hamur/ui-dom/data-table-primitive'

/** The RowCheckbox or SelectAllCheckbox a CheckboxIndicator is placed in. */
export const DataTableCheckboxContext = React.createContext<DataTableCheckboxPart | undefined>(
  undefined,
)

export function useDataTableCheckboxContext() {
  const context = React.useContext(DataTableCheckboxContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: DataTableCheckboxContext is missing. <DataTable.CheckboxIndicator> must be ' +
        'placed within <DataTable.RowCheckbox> or <DataTable.SelectAllCheckbox>.',
    )
  }
  return context
}
