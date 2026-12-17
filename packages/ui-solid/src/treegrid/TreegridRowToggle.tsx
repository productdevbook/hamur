import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useTreegridCellPart } from './context'

/**
 * Expands and collapses its row without selecting it. Hidden from assistive technology and not
 * focusable: the row's keys do the same. Renders nothing on a leaf unless `keepMounted`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridRowToggle(props: TreegridRowToggleProps): JSX.Element {
  return useTreegridCellPart('rowToggle', 'RowToggle', props, 'span')
}

export interface TreegridRowToggleState {
  /**
   * Whether the row is expanded.
   */
  expanded: boolean
  /**
   * Whether the row has no children.
   */
  leaf: boolean
  /**
   * Whether the row's children are loading.
   */
  loading: boolean
}

export interface TreegridRowToggleProps
  extends
    PartProps<TreegridRowToggleState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render the toggle on leaf rows too, to align them.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TreegridRowToggle {
  export type State = TreegridRowToggleState
  export type Props = TreegridRowToggleProps
}
