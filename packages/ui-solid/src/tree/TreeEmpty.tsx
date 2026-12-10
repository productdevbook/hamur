import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './TreeRoot'

/**
 * Content shown while the tree has no items. Renders nothing otherwise.
 * It has no ARIA role, since only items may sit inside a tree.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeEmpty(props: TreeEmptyProps): JSX.Element {
  return createComponent(parts.Empty, props as never)
}

export interface TreeEmptyState {}

export interface TreeEmptyProps
  extends
    PartProps<TreeEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeEmpty {
  export type State = TreeEmptyState
  export type Props = TreeEmptyProps
}
