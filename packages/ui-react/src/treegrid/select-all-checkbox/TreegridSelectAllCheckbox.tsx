'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridKeyedPart } from '../root/TreegridRoot'
import { TreegridCheckboxContext } from '../checkbox-indicator/TreegridCheckboxContext'
import type { TreegridCheckboxState } from '../row-checkbox/TreegridRowCheckbox'

/**
 * The checkbox that selects every row, or clears them when all are selected; mixed while some
 * are. Disabled rows keep their state. Needs a `multiple` treegrid.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSelectAllCheckbox(
  componentProps: TreegridSelectAllCheckbox.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const disabled = componentProps.disabled ?? false
  const checkbox = React.useMemo(() => ({ kind: 'all' as const, disabled }), [disabled])
  return (
    <TreegridCheckboxContext.Provider value={checkbox}>
      {useTreegridKeyedPart('selectAllCheckbox', componentProps, 'span')}
    </TreegridCheckboxContext.Provider>
  )
}

export interface TreegridSelectAllCheckboxState extends TreegridCheckboxState {}

export interface TreegridSelectAllCheckboxProps extends BaseUIComponentProps<
  'span',
  TreegridSelectAllCheckboxState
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

export namespace TreegridSelectAllCheckbox {
  export type State = TreegridSelectAllCheckboxState
  export type Props = TreegridSelectAllCheckboxProps
}
