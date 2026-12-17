'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridInstance, useTreegridKeyedPart } from '../root/TreegridRoot'
import { useTreegridSectionContext } from '../body/TreegridSectionContext'
import { TreegridRowContext } from '../row/TreegridRowContext'

/**
 * The row shown while there are no items; put a `Treegrid.Cell` with `colSpan` inside. It is not
 * a grid row: arrows skip it, and its controls are reached by Tab. Renders nothing otherwise.
 * Place it inside `Treegrid.Body`.
 * Renders a `<tr>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridEmpty(
  componentProps: TreegridEmpty.Props & React.RefAttributes<HTMLTableRowElement>,
) {
  useTreegridInstance()
  useTreegridSectionContext('Empty')
  const key = React.useId()
  const row = React.useMemo(() => ({ key, section: 'body' as const, placeholder: true }), [key])
  return (
    <TreegridRowContext.Provider value={row}>
      {useTreegridKeyedPart('empty', componentProps, 'tr')}
    </TreegridRowContext.Provider>
  )
}

export interface TreegridEmptyState {}

export interface TreegridEmptyProps extends BaseUIComponentProps<'tr', TreegridEmptyState> {}

export namespace TreegridEmpty {
  export type State = TreegridEmptyState
  export type Props = TreegridEmptyProps
}
