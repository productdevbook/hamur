'use client'
import * as React from 'react'
import type { TreeRow } from '@hamur/ui-core'
import type { TreegridOptions } from '@hamur/ui-dom/treegrid-primitive'
import { getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridInstance, useTreegridKeyedPart, useTreegridRows } from '../root/TreegridRoot'
import { TreegridSectionContext } from './TreegridSectionContext'
import type { TreegridSectionContext as SectionContext } from './TreegridSectionContext'

const CONTEXT: SectionContext = { section: 'body' }

/**
 * The body row group. A function child is called for each visible row in order, and renders its
 * `Treegrid.Row`; other children (`Treegrid.Empty`, a Virtualizer) render as they are.
 * Renders a `<tbody>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridBody(
  componentProps: TreegridBody.Props & React.RefAttributes<HTMLTableSectionElement>,
) {
  const instance = useTreegridInstance()
  const rows = useTreegridRows(instance)
  const { itemToStringValue } = instance.options as unknown as TreegridOptions
  const children = React.Children.toArray(
    ([] as unknown[])
      .concat(componentProps.children)
      .map((child) =>
        typeof child === 'function'
          ? rows.map((row, index) => (
              <React.Fragment
                key={itemToStringValue?.(row.value) ?? getVirtualizerValueKey(row.value, index)}
              >
                {(child as TreegridBodyRenderRow)(row, index)}
              </React.Fragment>
            ))
          : (child as React.ReactNode),
      ),
  )
  return (
    <TreegridSectionContext.Provider value={CONTEXT}>
      {useTreegridKeyedPart('body', { ...componentProps, children }, 'tbody')}
    </TreegridSectionContext.Provider>
  )
}

export type TreegridBodyRenderRow = (row: TreeRow<any>, index: number) => React.ReactNode

export interface TreegridBodyState {}

export interface TreegridBodyProps extends Omit<
  BaseUIComponentProps<'tbody', TreegridBodyState>,
  'children'
> {
  /**
   * A function of each visible row and its index that renders its `Treegrid.Row`, and other
   * children such as `Treegrid.Empty`.
   */
  children?:
    | TreegridBodyRenderRow
    | React.ReactNode
    | Array<TreegridBodyRenderRow | React.ReactNode>
}

export namespace TreegridBody {
  export type State = TreegridBodyState
  export type Props = TreegridBodyProps
  export type RenderRow = TreegridBodyRenderRow
}
