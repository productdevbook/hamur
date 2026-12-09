'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'
import { DataTableSectionContext } from '../body/DataTableSectionContext'
import type { DataTableSectionContext as SectionContext } from '../body/DataTableSectionContext'

const CONTEXT: SectionContext = { section: 'footer' }

/**
 * The footer row group: summary rows.
 * Renders a `<tfoot>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableFooter(
  componentProps: DataTableFooter.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  return (
    <DataTableSectionContext.Provider value={CONTEXT}>
      {useDataTableKeyedPart('footer', componentProps, 'tfoot')}
    </DataTableSectionContext.Provider>
  )
}

export interface DataTableFooterState {}

export interface DataTableFooterProps extends BaseUIComponentProps<'tfoot', DataTableFooterState> {}

export namespace DataTableFooter {
  export type State = DataTableFooterState
  export type Props = DataTableFooterProps
}
