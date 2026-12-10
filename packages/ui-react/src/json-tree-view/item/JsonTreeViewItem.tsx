'use client'
import * as React from 'react'
import type { JsonTreeViewNode, JsonTreeViewType } from '@hamur/ui-core'
import { checkJsonTreeViewParts } from '@hamur/ui-dom'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemElement } from '../../tree/item/TreeItem'
import type { TreeItemState } from '../../tree/item/TreeItem'

/**
 * The item of a node, with its row (`JsonTreeView.ItemContent`) and its members
 * (`JsonTreeView.Group`): Tree's item, named by its row and described by its type.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewItem(
  props: JsonTreeViewItem.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { node } = props
  React.useEffect(() => {
    checkJsonTreeViewParts({ part: 'Item', value: node })
  }, [node])
  return node ? <ItemElement {...props} /> : null
}

function ItemElement(props: JsonTreeViewItem.Props & React.RefAttributes<HTMLDivElement>) {
  return useTreeItemElement(props, props.node.id)
}

export interface JsonTreeViewItemState extends TreeItemState {
  /**
   * The type of the item's value.
   */
  type: JsonTreeViewType
}

export interface JsonTreeViewItemProps extends BaseUIComponentProps<'div', JsonTreeViewItemState> {
  /**
   * The node the Root's children function received.
   */
  node: JsonTreeViewNode
}

export namespace JsonTreeViewItem {
  export type State = JsonTreeViewItemState
  export type Props = JsonTreeViewItemProps
}
