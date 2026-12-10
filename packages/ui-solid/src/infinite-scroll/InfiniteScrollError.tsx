import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useInfiniteScrollSidePart } from './context'

/**
 * Renders its children only while its side's last load failed.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollError(props: InfiniteScrollErrorProps): JSX.Element {
  return useInfiniteScrollSidePart('error', props, 'div')
}

export interface InfiniteScrollErrorState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollErrorProps
  extends
    PartProps<InfiniteScrollErrorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side whose state the part shows. Inside a Sentinel, the Sentinel's side.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export namespace InfiniteScrollError {
  export type State = InfiniteScrollErrorState
  export type Props = InfiniteScrollErrorProps
}
