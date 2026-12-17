'use client'
import * as React from 'react'
import type { TreegridRowPart } from '@hamur/ui-dom/treegrid-primitive'

/** The Row (or the Empty row) the parts inside it are placed in. */
export const TreegridRowContext = React.createContext<TreegridRowPart | undefined>(undefined)

export function useTreegridRowContext(part: string) {
  const context = React.useContext(TreegridRowContext)
  if (context === undefined) {
    throw new Error(
      `Base UI: TreegridRowContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Row>.',
    )
  }
  return context
}
