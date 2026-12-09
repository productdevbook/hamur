import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useInfiniteScrollSidePart } from './context'

/**
 * Renders its children only once its side has no more to load.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollEnd(props: InfiniteScrollEndProps): JSX.Element {
  return useInfiniteScrollSidePart('end', props, 'div')
}

export interface InfiniteScrollEndState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollEndProps
  extends
    PartProps<InfiniteScrollEndState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side whose state the part shows. Inside a Sentinel, the Sentinel's side.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export namespace InfiniteScrollEnd {
  export type State = InfiniteScrollEndState
  export type Props = InfiniteScrollEndProps
}
