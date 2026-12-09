'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'
import { DataTableCheckboxContext } from '../checkbox-indicator/DataTableCheckboxContext'
import type { DataTableCheckboxState } from '../row-checkbox/DataTableRowCheckbox'

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Disabled rows keep their state. Needs a `multiple` table.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSelectAllCheckbox(
  componentProps: DataTableSelectAllCheckbox.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const disabled = componentProps.disabled ?? false
  const checkbox = React.useMemo(() => ({ kind: 'all' as const, disabled }), [disabled])
  return (
    <DataTableCheckboxContext.Provider value={checkbox}>
      {useDataTableKeyedPart('selectAllCheckbox', componentProps, 'span')}
    </DataTableCheckboxContext.Provider>
  )
}

export interface DataTableSelectAllCheckboxState extends DataTableCheckboxState {}

export interface DataTableSelectAllCheckboxProps extends BaseUIComponentProps<
  'span',
  DataTableSelectAllCheckboxState
> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace DataTableSelectAllCheckbox {
  export type State = DataTableSelectAllCheckboxState
  export type Props = DataTableSelectAllCheckboxProps
}
