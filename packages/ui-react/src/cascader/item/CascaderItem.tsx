'use client'
import * as React from 'react'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'
import { CascaderColumnContext, CascaderColumnsContext } from '../columns/CascaderColumnsContext'
import { CascaderItemRowContext } from './CascaderItemContext'

/**
 * An item of a column. A parent's press opens its column; a selectable item's press chooses it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderItem = withCascaderRoot(
  'Item',
  function CascaderItem(componentProps: CascaderItem.Props) {
    const { value, id: idProp } = componentProps
    const instance = useCascaderInstance()
    const column = React.useContext(CascaderColumnContext)
    const treeId = React.useContext(CascaderColumnsContext)
    const id = useBaseUiId(idProp)
    const partKey = React.useId()
    useVirtualizerItem()
    const row = React.useMemo(() => ({ value, column }), [value, column])

    return (
      <CascaderItemRowContext.Provider value={row}>
        {usePart(
          instance,
          'item',
          { ...componentProps, partKey, id, column, treeId } as UsePartProps,
          'div',
        )}
      </CascaderItemRowContext.Provider>
    )
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderItem.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CascaderItemState {
  /**
   * Whether the item is on the open path with its column shown.
   */
  expanded: boolean
  /**
   * Whether the item is selected (without `cascade`).
   */
  selected: boolean
  /**
   * Whether the item is checked (with `cascade`).
   */
  checked: boolean
  /**
   * Whether some of the item's descendants are checked, not all (with `cascade`).
   */
  indeterminate: boolean
  /**
   * Whether the item is disabled.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
  /**
   * Whether loading the item's children failed.
   */
  loadError: boolean
  /**
   * Whether the item has no children.
   */
  leaf: boolean
  /**
   * The item's level.
   */
  level: number
  /**
   * Whether the item can be chosen.
   */
  selectable: boolean
}

export interface CascaderItemProps extends BaseUIComponentProps<'div', CascaderItemState> {
  /**
   * The item, one of its column's `items`.
   */
  value: any
  /**
   * The item's index in its column, when the column renders only some of its items.
   */
  index?: number | undefined
}

export namespace CascaderItem {
  export type State = CascaderItemState
  export type Props = CascaderItemProps
}
