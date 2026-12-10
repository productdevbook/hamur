'use client'
import * as React from 'react'
import type { CascaderColumn } from '@hamur/ui-core'
import { cascaderColumnsOf } from '@hamur/ui-dom/cascader'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { CascaderPopupContext, useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderColumnsContext } from './CascaderColumnsContext'

/**
 * The tree: the columns of the open path side by side, or the search results, followed by its
 * status region. Without `Cascader.Popup` around it, it is the control itself.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderColumns = withCascaderRoot(
  'Columns',
  function CascaderColumns(componentProps: CascaderColumns.Props) {
    const { id: idProp, children, ...elementProps } = componentProps
    const instance = useCascaderInstance()
    const inPopup = React.useContext(CascaderPopupContext)
    const id = useBaseUiId(idProp)
    const columns = useSelect(instance, cascaderColumnsOf)

    const element = usePart(
      instance,
      'columns',
      {
        ...elementProps,
        id,
        inPopup,
        children: typeof children === 'function' ? columns.map(children) : children,
      } as UsePartProps,
      'div',
    )

    return (
      <CascaderColumnsContext.Provider value={id}>
        {element}
        {usePart(instance, 'columnsStatus', {}, 'div')}
      </CascaderColumnsContext.Provider>
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderColumns.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CascaderColumnsState {
  /**
   * Whether the cascader is disabled.
   */
  disabled: boolean
  /**
   * Whether several items can be selected.
   */
  multiple: boolean
  /**
   * Whether the search results are shown in place of the columns.
   */
  filtering: boolean
  /**
   * Whether there is nothing to show.
   */
  empty: boolean
}

export interface CascaderColumnsProps extends Omit<
  BaseUIComponentProps<'div', CascaderColumnsState>,
  'children'
> {
  /**
   * The columns: a node, or a function that renders each column of the open path.
   */
  children?: React.ReactNode | ((column: CascaderColumn) => React.ReactNode)
}

export namespace CascaderColumns {
  export type State = CascaderColumnsState
  export type Props = CascaderColumnsProps
}
