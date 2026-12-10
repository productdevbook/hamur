import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreeItemPart } from './context'

/**
 * The text of an item: what typeahead matches and what TreeSelect.Value shows.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemText(props: TreeItemTextProps): JSX.Element {
  return useTreeItemPart('itemText', props, 'span')
}

export interface TreeItemTextState {}

export interface TreeItemTextProps
  extends
    PartProps<TreeItemTextState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeItemText {
  export type State = TreeItemTextState
  export type Props = TreeItemTextProps
}
