'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TreeItemState } from '../item/TreeItem'
import { useTreeItemPart } from '../root/TreeRoot'

/**
 * The row of an item: its toggle, indicator and text. Its text names the item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemContent(
  props: TreeItemContent.Props & React.RefAttributes<HTMLDivElement>,
) {
  return useTreeItemPart('itemContent', props, 'div')
}

export interface TreeItemContentState extends TreeItemState {}

export interface TreeItemContentProps extends BaseUIComponentProps<'div', TreeItemContentState> {}

export namespace TreeItemContent {
  export type State = TreeItemContentState
  export type Props = TreeItemContentProps
}
