'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useTreegridInstance, useTreegridKeyedPart } from '../root/TreegridRoot'
import { useTreegridColumnHeaderContext } from '../column-header/TreegridColumnHeaderContext'

/**
 * The button that sorts its column. Its content is its name. Place it inside a
 * `Treegrid.ColumnHeader` that has a `column`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSortTrigger(
  componentProps: TreegridSortTrigger.Props & React.RefAttributes<HTMLButtonElement>,
) {
  useTreegridInstance()
  const header = useTreegridColumnHeaderContext('SortTrigger')
  return useTreegridKeyedPart('sortTrigger', { ...componentProps, header }, 'button')
}

export interface TreegridSortTriggerState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TreegridSortTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TreegridSortTriggerState> {
  /**
   * The direction a press sorts an unsorted column in.
   * @default 'ascending'
   */
  firstDirection?: DataTableSortDirection | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace TreegridSortTrigger {
  export type State = TreegridSortTriggerState
  export type Props = TreegridSortTriggerProps
}
