import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCascaderInstance } from './context'

/**
 * Content shown while the search has no results, or the first column has no items.
 * Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderEmpty(props: CascaderEmptyProps): JSX.Element {
  const instance = useCascaderInstance('Empty')
  return instance ? usePart(instance, 'empty', props as UsePartProps, 'div') : null
}

export interface CascaderEmptyState {}

export interface CascaderEmptyProps
  extends
    PartProps<CascaderEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderEmpty {
  export type State = CascaderEmptyState
  export type Props = CascaderEmptyProps
}
