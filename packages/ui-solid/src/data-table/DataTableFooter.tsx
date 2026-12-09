import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { DataTableSectionContextProvider, useDataTableKeyedPart } from './context'

const CONTEXT = { section: 'footer' } as const

/**
 * The footer row group: summary rows.
 * Renders a `<tfoot>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableFooter(props: DataTableFooterProps): JSX.Element {
  return createComponent(DataTableSectionContextProvider, {
    value: CONTEXT,
    get children() {
      return useDataTableKeyedPart('footer', props, 'tfoot')
    },
  })
}

export interface DataTableFooterState {}

export interface DataTableFooterProps
  extends
    PartProps<DataTableFooterState>,
    Omit<JSX.HTMLAttributes<HTMLTableSectionElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DataTableFooter {
  export type State = DataTableFooterState
  export type Props = DataTableFooterProps
}
