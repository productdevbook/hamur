import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { DataTableSectionContextProvider, useDataTableKeyedPart } from './context'

const CONTEXT = { section: 'body' } as const

/**
 * The body row group: the data rows, and `DataTable.Empty` while there are none.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableBody(props: DataTableBodyProps): JSX.Element {
  return createComponent(DataTableSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useDataTableKeyedPart('body', props, 'tbody')
    },
  })
}

export interface DataTableBodyState {}

export interface DataTableBodyProps
  extends
    PartProps<DataTableBodyState>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DataTableBody {
  export type State = DataTableBodyState
  export type Props = DataTableBodyProps
}
