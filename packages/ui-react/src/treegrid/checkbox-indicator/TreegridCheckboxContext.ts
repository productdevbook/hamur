'use client'
import * as React from 'react'
import type { TreegridCheckboxPart } from '@hamur/ui-dom/treegrid-primitive'

/** The RowCheckbox or SelectAllCheckbox a CheckboxIndicator is placed in. */
export const TreegridCheckboxContext = React.createContext<TreegridCheckboxPart | undefined>(
  undefined,
)

export function useTreegridCheckboxContext() {
  const context = React.useContext(TreegridCheckboxContext)
  if (context === undefined) {
    throw new Error(
      'Base UI: TreegridCheckboxContext is missing. <Treegrid.CheckboxIndicator> must be ' +
        'placed within <Treegrid.RowCheckbox> or <Treegrid.SelectAllCheckbox>.',
    )
  }
  return context
}
