import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useTreeSelectInstance } from './context'

/**
 * A polite status region for the filter's result, such as the number of matches.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree Select](https://base-ui.com/react/components/tree-select)
 */
export function TreeSelectStatus(props: TreeSelectStatusProps): JSX.Element {
  return usePart(useTreeSelectInstance(), 'status', props as UsePartProps, 'div')
}

export interface TreeSelectStatusState {}

export interface TreeSelectStatusProps
  extends
    PartProps<TreeSelectStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TreeSelectStatus {
  export type State = TreeSelectStatusState
  export type Props = TreeSelectStatusProps
}
