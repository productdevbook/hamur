import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useGridListItemPart } from './context'

/**
 * The text of a row: it names the row, and typeahead matches it.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListItemText(props: GridListItemTextProps): JSX.Element {
  return useGridListItemPart('itemText', props, 'span')
}

export interface GridListItemTextState {}

export interface GridListItemTextProps
  extends
    PartProps<GridListItemTextState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
}

export namespace GridListItemText {
  export type State = GridListItemTextState
  export type Props = GridListItemTextProps
}
