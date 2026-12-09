'use client'
import * as React from 'react'
import type { JsonTreeViewNode } from '@hamur/ui-core'

export interface JsonTreeViewRootContext {
  /** The Root's children: the row of a node. */
  template: (node: JsonTreeViewNode) => React.ReactNode
  /** Whether a Virtualizer renders the rows: a Group renders none. */
  virtualized: boolean
}

export const JsonTreeViewRootContext = React.createContext<JsonTreeViewRootContext | undefined>(
  undefined,
)

export function useJsonTreeViewRootContext() {
  const context = React.useContext(JsonTreeViewRootContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: JsonTreeViewRootContext is missing. JsonTreeView parts must be placed within ' +
        '<JsonTreeView.Root>.',
    )
  }
  return context
}
