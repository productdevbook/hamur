import { createEffect, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { JsonTreeViewNode, JsonTreeViewType, Props as CoreProps } from '@hamur/ui-core'
import { checkJsonTreeViewParts } from '@hamur/ui-dom'
import { useTreeItemElement } from '../tree/TreeItem'
import { useJsonTreeViewRootContext } from './context'
import type { TreeItemProps, TreeItemState } from '../tree/TreeItem'

/**
 * The item of a node, with its row (`JsonTreeView.ItemContent`) and its members
 * (`JsonTreeView.Group`): Tree's item, named by its row and described by its type.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewItem(props: JsonTreeViewItemProps): JSX.Element {
  useJsonTreeViewRootContext()
  createEffect(
    () => props.node,
    (node) => checkJsonTreeViewParts({ part: 'Item', value: node }),
  )
  return <Show when={props.node}>{useTreeItemElement(props, () => props.node.id)}</Show>
}

export interface JsonTreeViewItemState extends TreeItemState {
  /**
   * The type of the item's value.
   */
  type: JsonTreeViewType
}

export interface JsonTreeViewItemProps
  extends
    Omit<TreeItemProps, 'value' | 'label' | 'render' | 'className' | 'style'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The node the Root's children function received.
   */
  node: JsonTreeViewNode
  render?: ((props: CoreProps, state: JsonTreeViewItemState) => JSX.Element) | undefined
  className?: ((state: JsonTreeViewItemState) => string | undefined) | undefined
  style?:
    | Record<string, unknown>
    | string
    | ((state: JsonTreeViewItemState) => Record<string, unknown> | string | undefined)
    | undefined
}

export namespace JsonTreeViewItem {
  export type State = JsonTreeViewItemState
  export type Props = JsonTreeViewItemProps
}
