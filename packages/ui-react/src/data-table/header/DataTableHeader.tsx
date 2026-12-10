'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'
import { DataTableSectionContext } from '../body/DataTableSectionContext'
import type { DataTableSectionContext as SectionContext } from '../body/DataTableSectionContext'

const CONTEXT: SectionContext = { section: 'header' }

/**
 * The header row group: the rows of column headers.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableHeader(
  componentProps: DataTableHeader.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  return (
    <DataTableSectionContext.Provider value={CONTEXT}>
      {useDataTableKeyedPart('header', componentProps, 'thead')}
    </DataTableSectionContext.Provider>
  )
}

export interface DataTableHeaderState {}

export interface DataTableHeaderProps extends BaseUIComponentProps<'thead', DataTableHeaderState> {}

export namespace DataTableHeader {
  export type State = DataTableHeaderState
  export type Props = DataTableHeaderProps
}
