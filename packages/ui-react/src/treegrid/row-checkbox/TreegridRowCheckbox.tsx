'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridCellPart, useTreegridInstance } from '../root/TreegridRoot'
import { useTreegridRowContext } from '../row/TreegridRowContext'
import { TreegridCheckboxContext } from '../checkbox-indicator/TreegridCheckboxContext'

/**
 * The checkbox that selects its row; mixed for a parent whose descendants are partly checked
 * under `cascade`. A press or Space toggles the row; with Shift it selects the range from the
 * last toggled row. Not a tab stop: the row's Space does the same.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowCheckbox(
  componentProps: TreegridRowCheckbox.Props & React.RefAttributes<HTMLSpanElement>,
) {
  useTreegridInstance()
  const row = useTreegridRowContext('RowCheckbox')
  const disabled = componentProps.disabled ?? false
  const checkbox = React.useMemo(() => ({ kind: 'row' as const, row, disabled }), [row, disabled])
  return (
    <TreegridCheckboxContext.Provider value={checkbox}>
      {useTreegridCellPart('rowCheckbox', 'RowCheckbox', componentProps, 'span', row)}
    </TreegridCheckboxContext.Provider>
  )
}

export interface TreegridCheckboxState {
  /**
   * Whether the checkbox is ticked.
   */
  checked: boolean
  /**
   * Whether it is mixed: some but not all of the rows it stands for are selected.
   */
  indeterminate: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TreegridRowCheckboxState extends TreegridCheckboxState {}

export interface TreegridRowCheckboxProps extends BaseUIComponentProps<
  'span',
  TreegridRowCheckboxState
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

export namespace TreegridRowCheckbox {
  export type State = TreegridRowCheckboxState
  export type Props = TreegridRowCheckboxProps
}
