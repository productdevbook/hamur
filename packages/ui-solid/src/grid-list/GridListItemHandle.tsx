import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useGridListItemPart } from './context'

/**
 * The part of a row a drag starts from. While it is mounted, the rest of the row does not
 * start a drag.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemHandle(props: GridListItemHandleProps): JSX.Element {
  return useGridListItemPart('itemHandle', props, 'span')
}

export interface GridListItemHandleState {
  /**
   * Whether the row is being dragged.
   */
  dragging: boolean
  /**
   * Whether the row is disabled.
   */
  disabled: boolean
}

export interface GridListItemHandleProps
  extends
    PartProps<GridListItemHandleState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace GridListItemHandle {
  export type State = GridListItemHandleState
  export type Props = GridListItemHandleProps
}
