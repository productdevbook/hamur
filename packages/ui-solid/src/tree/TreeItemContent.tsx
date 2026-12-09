import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreeItemPart } from './context'
import type { TreeItemState } from './TreeItem'

/**
 * The row of an item: its toggle, indicator and text. Its text names the item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemContent(props: TreeItemContentProps): JSX.Element {
  return useTreeItemPart('itemContent', props, 'div')
}

export interface TreeItemContentState extends TreeItemState {}

export interface TreeItemContentProps
  extends
    PartProps<TreeItemContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeItemContent {
  export type State = TreeItemContentState
  export type Props = TreeItemContentProps
}
