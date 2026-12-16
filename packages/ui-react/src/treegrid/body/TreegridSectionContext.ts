'use client'
import * as React from 'react'
import type { TreegridSection } from '@hamur/ui-dom/treegrid'

export interface TreegridSectionContext {
  section: TreegridSection
}

export const TreegridSectionContext = React.createContext<TreegridSectionContext | undefined>(
  undefined,
)

const BODY: TreegridSectionContext = { section: 'body' }

/** `inBody`: a row a Virtualizer renders in the Body's place, which is a body row. */
export function useTreegridSectionContext(part: string, inBody = false) {
  const context = React.useContext(TreegridSectionContext)
  if (context === undefined) {
    if (inBody) {
      return BODY
    }
    throw new Error(
      `Base UI: TreegridSectionContext is missing. <Treegrid.${part}> must be placed within ` +
        '<Treegrid.Header>, <Treegrid.Body> or <Treegrid.Footer>.',
    )
  }
  return context
}
