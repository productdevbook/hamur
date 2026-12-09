'use client'
import * as React from 'react'
import type { TreeDropPosition } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { TreeItemRowContext, useTreeInstance } from '../root/TreeRoot'
import { useVirtualizerItem } from '../../virtualizer/VirtualizerHostContext'

/**
 * An item of the tree, with its row (`Tree.ItemContent`) and its children (`Tree.Group`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItem(props: TreeItem.Props & React.RefAttributes<HTMLDivElement>) {
  const { value = null } = props
  return useTreeItemElement(props, value)
}

/** An Item of the tree it is placed in, whose row has `value`; the parts inside read the row. */
export function useTreeItemElement(props: object, value: unknown) {
  const instance = useTreeInstance()
  const virtualRow = useVirtualizerItem()
  const parentRow = React.useContext(TreeItemRowContext)
  const partKey = React.useId()
  const { active = false, index } = props as {
    active?: boolean | undefined
    index?: number | undefined
  }
  const level = parentRow ? parentRow.level + 1 : 1
  const contentId = `base-ui-${partKey}-content`
  const row = React.useMemo(
    () => ({ key: partKey, value, level, active, contentId }),
    [partKey, value, level, active, contentId],
  )
  const own = {
    ...props,
    partKey,
    index: index ?? virtualRow?.index,
    parent: parentRow ? parentRow.value : null,
    level,
    contentId,
    virtual: virtualRow != null,
  }
  return (
    <TreeItemRowContext.Provider value={row}>
      {usePart(instance, 'item', own as unknown as UsePartProps, 'div')}
    </TreeItemRowContext.Provider>
  )
}

export interface TreeItemState {
  /**
   * Whether the item is open.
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
   * Whether the item should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the item is highlighted (it holds focus).
   */
  highlighted: boolean
  /**
   * Whether the item is the current one.
   */
  active: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
  /**
   * Whether the last load of the item's children failed.
   */
  loadError: boolean
  /**
   * Whether the item has no children.
   */
  leaf: boolean
  /**
   * The depth of the item, from 1 at the top level.
   */
  level: number
  /**
   * Whether the item matches TreeSelect.Input's query.
   */
  match: boolean
  /**
   * Whether the item is being moved.
   */
  moving: boolean
  /**
   * Where a dragged item would land relative to this one.
   */
  dropTarget: TreeDropPosition | null
}

export interface TreeItemProps extends BaseUIComponentProps<'div', TreeItemState> {
  children?: React.ReactNode
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * Overrides the text that typeahead matches. By default the text of `Tree.ItemText`.
   */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. Its descendants are disabled too.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the item can be selected. Overrides the root's `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the item is a parent whose `Tree.Group` is not rendered yet, so expanding it calls
   * `loadChildren`.
   * @default false
   */
  expandable?: boolean | undefined
  /**
   * Whether the item is the current one (the page shown), as `aria-current="page"`.
   * @default false
   */
  active?: boolean | undefined
  /**
   * Virtualized only: the position of the row among the visible rows.
   */
  index?: number | undefined
}

export namespace TreeItem {
  export type State = TreeItemState
  export type Props = TreeItemProps
}
