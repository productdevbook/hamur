'use client'
import * as React from 'react'
import type { TreegridHeaderPart } from '@hamur/ui-dom/treegrid-primitive'

/** The ColumnHeader its SortTrigger and SortIndicator are placed in. */
export const TreegridColumnHeaderContext = React.createContext<TreegridHeaderPart | undefined>(
  undefined,
)

export function useTreegridColumnHeaderContext(part: string) {
  const context = React.useContext(TreegridColumnHeaderContext)
  if (context === undefined) {
    throw new Error(
      `Base UI: TreegridColumnHeaderContext is missing. <Treegrid.${part}> must be placed ` +
        'within <Treegrid.ColumnHeader>.',
    )
  }
  return context
}
