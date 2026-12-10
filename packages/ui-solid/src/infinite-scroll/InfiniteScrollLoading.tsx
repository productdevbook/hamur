import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useInfiniteScrollSidePart } from './context'

/**
 * Renders its children only while its side loads, such as a spinner or skeletons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollLoading(props: InfiniteScrollLoadingProps): JSX.Element {
  return useInfiniteScrollSidePart('loading', props, 'div')
}

export interface InfiniteScrollLoadingState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollLoadingProps
  extends
    PartProps<InfiniteScrollLoadingState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side whose state the part shows. Inside a Sentinel, the Sentinel's side.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export namespace InfiniteScrollLoading {
  export type State = InfiniteScrollLoadingState
  export type Props = InfiniteScrollLoadingProps
}
