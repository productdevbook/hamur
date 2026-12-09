'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'
import { DataTableSectionContext } from './DataTableSectionContext'
import type { DataTableSectionContext as SectionContext } from './DataTableSectionContext'

const CONTEXT: SectionContext = { section: 'body' }

/**
 * The body row group: the data rows, and `DataTable.Empty` while there are none.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableBody(
  componentProps: DataTableBody.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  return (
    <DataTableSectionContext.Provider value={CONTEXT}>
      {useDataTableKeyedPart('body', componentProps, 'tbody')}
    </DataTableSectionContext.Provider>
  )
}

export interface DataTableBodyState {}

export interface DataTableBodyProps extends BaseUIComponentProps<'tbody', DataTableBodyState> {}

export namespace DataTableBody {
  export type State = DataTableBodyState
  export type Props = DataTableBodyProps
}
