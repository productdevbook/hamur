'use client'
import * as React from 'react'
import type { DataTableSection } from '@hamur/ui-core'

export interface DataTableSectionContext {
  section: DataTableSection
}

export const DataTableSectionContext = React.createContext<DataTableSectionContext | undefined>(
  undefined,
)

const BODY: DataTableSectionContext = { section: 'body' }

/** `inBody`: a row a Virtualizer renders in the Body's place, which is a body row. */
export function useDataTableSectionContext(part: string, inBody = false) {
  const context = React.useContext(DataTableSectionContext)
  if (context === undefined) {
    if (inBody) {
      return BODY
    }
    throw new Error(
      `Base UI: DataTableSectionContext is missing. <DataTable.${part}> must be placed within ` +
        '<DataTable.Header>, <DataTable.Body> or <DataTable.Footer>.',
    )
  }
  return context
}
