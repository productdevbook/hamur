'use client'
import * as React from 'react'
import type { CascaderColumn as CascaderColumnData } from '@hamur/ui-core'
import type { CascaderOptions } from '@hamur/ui-dom/cascader'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import type { BaseUIComponentProps } from '../../internals/types'
import { defaultItemEquality } from '../../internals/itemEquality'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { cascaderApi, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderColumnContext, CascaderColumnsContext } from '../columns/CascaderColumnsContext'
import {
  VirtualizerHostProvider,
  useVirtualizerHost,
} from '../../virtualizer/VirtualizerHostContext'

const selectRevision = (state: { revision: number }) => state.revision
const selectEquality = (_: unknown, options: CascaderOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality

/**
 * One column: the first level, the children of an item on the open path, or the search results.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderColumn = withCascaderRoot(
  'Column',
  function CascaderColumn(componentProps: CascaderColumn.Props) {
    const { column, children, ...elementProps } = componentProps
    const instance = useCascaderInstance()
    const treeId = React.useContext(CascaderColumnsContext)
    const partKey = React.useId()
    const api = cascaderApi(instance)
    useSelect(instance, selectRevision)
    const isEqual = useSelect(instance, selectEquality)
    const virtualizer = useVirtualizerHost({ componentName: 'Cascader', itemAria: 'set' })
    const level = column.results ? 1 : column.level
    useIsoLayoutEffect(
      () => api.columns.add(level, virtualizer.registry),
      [api, level, virtualizer.registry],
    )
    const highlighted = api.controller.getHighlightedValue()
    const activeIndex =
      virtualizer.active && highlighted !== undefined
        ? column.items.findIndex((item) => isEqual(item, highlighted))
        : -1
    const virtualizerState = React.useMemo(
      () => ({
        collection: column.items,
        groups: null,
        activeItem: activeIndex === -1 ? null : { index: activeIndex, scroll: false },
        columns: null,
      }),
      [column.items, activeIndex],
    )

    const element = usePart(
      instance,
      'column',
      {
        ...elementProps,
        partKey,
        column,
        treeId,
        children:
          typeof children === 'function'
            ? column.items.map((item, index) => children(item, index))
            : children,
      } as UsePartProps,
      'div',
    )

    return (
      <CascaderColumnContext.Provider value={column}>
        <VirtualizerHostProvider host={virtualizer.host} state={virtualizerState}>
          {element}
        </VirtualizerHostProvider>
      </CascaderColumnContext.Provider>
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderColumn.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CascaderColumnState {
  /**
   * The level of the column's items; the results are level 1.
   */
  level: number
  /**
   * Whether the column holds the search results.
   */
  results: boolean
  /**
   * Whether the parent's children are loading.
   */
  loading: boolean
  /**
   * Whether the column has no items.
   */
  empty: boolean
}

export interface CascaderColumnProps extends Omit<
  BaseUIComponentProps<'div', CascaderColumnState>,
  'children'
> {
  /**
   * The column to render, as `Cascader.Columns` hands it over.
   */
  column: CascaderColumnData
  /**
   * The items: a node, or a function that renders each item of the column.
   */
  children?: React.ReactNode | ((item: any, index: number) => React.ReactNode)
}

export namespace CascaderColumn {
  export type State = CascaderColumnState
  export type Props = CascaderColumnProps
  export type Data = CascaderColumnData
}
