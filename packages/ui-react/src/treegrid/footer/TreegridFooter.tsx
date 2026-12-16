'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridKeyedPart } from '../root/TreegridRoot'
import { TreegridSectionContext } from '../body/TreegridSectionContext'
import type { TreegridSectionContext as SectionContext } from '../body/TreegridSectionContext'

const CONTEXT: SectionContext = { section: 'footer' }

/**
 * The footer row group: summary rows.
 * Renders a `<tfoot>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridFooter(
  componentProps: TreegridFooter.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  return (
    <TreegridSectionContext.Provider value={CONTEXT}>
      {useTreegridKeyedPart('footer', componentProps, 'tfoot')}
    </TreegridSectionContext.Provider>
  )
}

export interface TreegridFooterState {}

export interface TreegridFooterProps extends BaseUIComponentProps<'tfoot', TreegridFooterState> {}

export namespace TreegridFooter {
  export type State = TreegridFooterState
  export type Props = TreegridFooterProps
}
