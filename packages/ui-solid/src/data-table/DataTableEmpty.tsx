import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableRowPart } from '@hamur/ui-dom/data-table-primitive'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  DataTableRowContextProvider,
  useDataTableInstance,
  useDataTableSectionContext,
} from './context'

/**
 * The row shown while the body has no rows; put a `DataTable.Cell` with `colSpan` inside.
 * It is not a grid row: arrows skip it, and its controls are reached by Tab. Renders nothing
 * otherwise. Place it inside `DataTable.Body`.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableEmpty(props: DataTableEmptyProps): JSX.Element {
  const instance = useDataTableInstance()
  useDataTableSectionContext('Empty')
  const key = createUniqueId()
  const row: DataTableRowPart = {
    key,
    section: 'body',
    value: undefined,
    disabled: false,
    selectable: false,
    placeholder: true,
  }
  return createComponent(DataTableRowContextProvider, {
    value: () => row,
    get children() {
      return usePart(instance, 'empty', merge(props, { key }) as UsePartProps, 'tr')
    },
  })
}

export interface DataTableEmptyState {}

export interface DataTableEmptyProps
  extends
    PartProps<DataTableEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLTableRowElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DataTableEmpty {
  export type State = DataTableEmptyState
  export type Props = DataTableEmptyProps
}
