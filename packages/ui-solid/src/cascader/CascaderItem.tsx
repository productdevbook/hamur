import { createComponent, createMemo, createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useVirtualizerItem } from '../virtualizer/context'
import {
  CascaderColumnContext,
  CascaderColumnsContext,
  CascaderRowContext,
  useCascaderInstance,
} from './context'

/**
 * An item of a column. A parent's press opens its column; a selectable item's press chooses it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderItem(props: CascaderItemProps): JSX.Element {
  const instance = useCascaderInstance('Item')
  const column = useContext(CascaderColumnContext)
  const columns = useContext(CascaderColumnsContext)
  if (!instance) return null
  const id = useBaseUiId(() => props.id)
  useVirtualizerItem()
  const row = createMemo(() => ({ value: props.value, column: column?.() }))
  return createComponent(CascaderRowContext, {
    value: row,
    get children() {
      return usePart(
        instance,
        'item',
        merge(props, {
          partKey: createUniqueId(),
          get id() {
            return id()
          },
          get column() {
            return column?.()
          },
          get treeId() {
            return columns.treeId
          },
        }) as UsePartProps,
        'div',
      )
    },
  }) as unknown as JSX.Element
}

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

export interface CascaderItemProps
  extends
    PartProps<CascaderItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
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
