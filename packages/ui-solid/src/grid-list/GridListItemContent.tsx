import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useGridListItemPart } from './context'
import type { GridListItemState } from './GridListItem'

/**
 * The one cell of a row: its text, description, indicator and controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemContent(props: GridListItemContentProps): JSX.Element {
  return useGridListItemPart('itemContent', props, 'div')
}

export interface GridListItemContentState extends GridListItemState {}

export interface GridListItemContentProps
  extends
    PartProps<GridListItemContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace GridListItemContent {
  export type State = GridListItemContentState
  export type Props = GridListItemContentProps
}
