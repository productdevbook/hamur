import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { DataTableSectionContextProvider, useDataTableKeyedPart } from './context'

const CONTEXT = { section: 'header' } as const

/**
 * The header row group: the rows of column headers.
 * Renders a `<thead>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableHeader(props: DataTableHeaderProps): JSX.Element {
  return createComponent(DataTableSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useDataTableKeyedPart('header', props, 'thead')
    },
  })
}

export interface DataTableHeaderState {}

export interface DataTableHeaderProps
  extends
    PartProps<DataTableHeaderState>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DataTableHeader {
  export type State = DataTableHeaderState
  export type Props = DataTableHeaderProps
}
