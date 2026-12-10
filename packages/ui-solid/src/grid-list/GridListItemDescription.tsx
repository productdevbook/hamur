import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useGridListItemPart } from './context'

/**
 * A description of a row, read after its name.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemDescription(props: GridListItemDescriptionProps): JSX.Element {
  return useGridListItemPart('itemDescription', props, 'span')
}

export interface GridListItemDescriptionState {}

export interface GridListItemDescriptionProps
  extends
    PartProps<GridListItemDescriptionState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace GridListItemDescription {
  export type State = GridListItemDescriptionState
  export type Props = GridListItemDescriptionProps
}
