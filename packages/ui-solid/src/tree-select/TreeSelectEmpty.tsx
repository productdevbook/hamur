import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

/**
 * Content shown while the tree has no items, or the Input's text matches none.
 * Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectEmpty(props: TreeSelectEmptyProps): JSX.Element {
  return usePart(useTreeSelectInstance(), 'empty', props as UsePartProps, 'div')
}

export interface TreeSelectEmptyState {}

export interface TreeSelectEmptyProps
  extends
    PartProps<TreeSelectEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeSelectEmpty {
  export type State = TreeSelectEmptyState
  export type Props = TreeSelectEmptyProps
}
