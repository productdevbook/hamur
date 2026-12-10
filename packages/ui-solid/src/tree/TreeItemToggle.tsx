import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreeItemPart } from './context'

/**
 * Opens and closes its item without selecting it. Hidden from assistive technology and not
 * focusable: the item's keys do the same.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemToggle(props: TreeItemToggleProps): JSX.Element {
  return useTreeItemPart('itemToggle', props, 'span')
}

export interface TreeItemToggleState {
  /**
   * Whether the item is open.
   */
  expanded: boolean
  /**
   * Whether the item has no children.
   */
  leaf: boolean
  /**
   * Whether the item's children are loading.
   */
  loading: boolean
}

export interface TreeItemToggleProps
  extends
    PartProps<TreeItemToggleState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render the toggle for leaves too, to align the rows.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreeItemToggle {
  export type State = TreeItemToggleState
  export type Props = TreeItemToggleProps
}
