'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridKeyedPart } from '../root/TreegridRoot'
import { TreegridSectionContext } from '../body/TreegridSectionContext'
import type { TreegridSectionContext as SectionContext } from '../body/TreegridSectionContext'

const CONTEXT: SectionContext = { section: 'header' }

/**
 * The header row group: the rows of column headers.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridHeader(
  componentProps: TreegridHeader.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  return (
    <TreegridSectionContext.Provider value={CONTEXT}>
      {useTreegridKeyedPart('header', componentProps, 'thead')}
    </TreegridSectionContext.Provider>
  )
}

export interface TreegridHeaderState {}

export interface TreegridHeaderProps extends BaseUIComponentProps<'thead', TreegridHeaderState> {}

export namespace TreegridHeader {
  export type State = TreegridHeaderState
  export type Props = TreegridHeaderProps
}
