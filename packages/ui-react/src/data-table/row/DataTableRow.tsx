'use client'
import * as React from 'react'
import type { DataTableActionDetails } from '@hamur/ui-dom'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useDataTableInstance } from '../root/DataTableRoot'
import {
  DataTableSectionContext,
  useDataTableSectionContext,
} from '../body/DataTableSectionContext'
import { DataTableRowContext } from './DataTableRowContext'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * A row of the table, in its header, body or footer.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRow(
  componentProps: DataTableRow.Props & React.RefAttributes<HTMLTableRowElement>,
) {
  const instance = useDataTableInstance()
  const outerSection = React.useContext(DataTableSectionContext)?.section
  const virtualRow = useVirtualizerItem(outerSection !== 'header' && outerSection !== 'footer')
  const { section } = useDataTableSectionContext('Row', virtualRow != null)
  const partKey = React.useId()
  const { value, disabled = false, selectable = true } = componentProps
  const index = componentProps.index ?? virtualRow?.index
  const { ref: measureRef, ...virtualProps } = (virtualRow?.elementProps ?? {}) as {
    ref?: React.Ref<HTMLElement>
    style?: React.CSSProperties
  }
  const columnStart = virtualRow?.props.columnStart
  const columnEnd = virtualRow?.props.columnEnd
  const row = React.useMemo(
    () => ({ key: partKey, section, value, disabled, selectable, index, columnStart, columnEnd }),
    [partKey, section, value, disabled, selectable, index, columnStart, columnEnd],
  )
  const { style } = componentProps
  const virtualStyle = virtualProps.style
  const own = {
    ...virtualProps,
    ...componentProps,
    partKey,
    section,
    index,
    ref: [componentProps.ref, measureRef],
    style:
      virtualStyle && style
        ? (state: DataTableRow.State) => ({
            ...virtualStyle,
            ...(typeof style === 'function' ? style(state) : style),
          })
        : (style ?? virtualStyle),
  }
  return (
    <DataTableRowContext.Provider value={row}>
      {usePart(instance, 'row', own as unknown as UsePartProps, 'tr')}
    </DataTableRowContext.Provider>
  )
}

export interface DataTableRowState {
  /**
   * Whether the row is selected.
   */
  selected: boolean
  /**
   * Whether the row should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether focus is in one of the row's cells (grid mode).
   */
  highlighted: boolean
}

export interface DataTableRowProps extends BaseUIComponentProps<'tr', DataTableRowState> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this row. Required in `DataTable.Body`; header and footer
   * rows take none.
   */
  value?: any
  /**
   * The row's name in the announcements, when it has no `DataTable.RowHeader`.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. In grid mode the row stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the row can be selected, in a table that is `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Grid mode only: called when the row is activated (Enter on a cell without controls, or a
   * press that does not select).
   */
  onAction?: ((eventDetails: DataTableActionDetails) => void) | undefined
  /**
   * Virtualized only: the position of the row in `rows`.
   */
  index?: number | undefined
}

export namespace DataTableRow {
  export type State = DataTableRowState
  export type Props = DataTableRowProps
  export type ActionDetails = DataTableActionDetails
}
