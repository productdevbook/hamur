'use client'
import * as React from 'react'
import type { JsonTreeViewType } from '@hamur/ui-core'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeInstance, useTreeItemPart, useTreeItemRow } from '../../tree/root/TreeRoot'

/**
 * The number of members of the item's node: `3 keys` for an object, `2 items` for an array or a
 * range. Renders nothing for a leaf, `{}` and `[]` included.
 * Renders a `<span>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewCount(
  props: JsonTreeViewCount.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const api = useTreeInstance().api as unknown as JsonTreeViewApi
  const node = api.getNode(useTreeItemRow().value)
  const children = props.children ?? (node ? api.json.getCountText(node) : null)
  return useTreeItemPart('count', { ...props, children }, 'span')
}

export interface JsonTreeViewCountState {
  /**
   * The type of the node's value.
   */
  type: JsonTreeViewType
  /**
   * The number of members.
   */
  count: number
}

export interface JsonTreeViewCountProps extends BaseUIComponentProps<
  'span',
  JsonTreeViewCountState
> {}

export namespace JsonTreeViewCount {
  export type State = JsonTreeViewCountState
  export type Props = JsonTreeViewCountProps
}
