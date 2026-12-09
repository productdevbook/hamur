import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './GridListRoot'

/**
 * Content shown while the list has no rows. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListEmpty(props: GridListEmptyProps): JSX.Element {
  return createComponent(parts.Empty, props as never)
}

export interface GridListEmptyState {}

export interface GridListEmptyProps
  extends
    PartProps<GridListEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace GridListEmpty {
  export type State = GridListEmptyState
  export type Props = GridListEmptyProps
}
