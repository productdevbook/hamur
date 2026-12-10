import { createComponent, createUniqueId } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollSentinelState as CoreInfiniteScrollSentinelState,
  InfiniteScrollSide,
  InfiniteScrollSideStatus,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import { SentinelSideContext, useInfiniteScrollInstance } from './context'

/**
 * The edge a side loads from when the user nears it, placed before the Feed (start) or after it
 * (end), and the container of that side's Trigger, Loading, Error and End.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollSentinel(props: InfiniteScrollSentinelProps): JSX.Element {
  const instance = useInfiniteScrollInstance()
  const partKey = createUniqueId()
  return createComponent(SentinelSideContext, {
    value: () => props.side ?? 'end',
    get children() {
      return usePart(
        instance,
        'sentinel',
        withProps(props, { key: { value: partKey, enumerable: true } }) as UsePartProps,
        'div',
      )
    },
  })
}

export interface InfiniteScrollSentinelState extends CoreInfiniteScrollSentinelState {
  /**
   * The side the sentinel loads.
   */
  side: InfiniteScrollSide
  /**
   * The side's status.
   */
  status: InfiniteScrollSideStatus
  /**
   * Whether the side does not load automatically: manual mode, or after `maxAutoLoads`.
   */
  paused: boolean
}

export interface InfiniteScrollSentinelProps
  extends
    PartProps<InfiniteScrollSentinelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side the sentinel loads: `start` before the Feed, `end` after it.
   * @default 'end'
   */
  side?: InfiniteScrollSide | undefined
}

export namespace InfiniteScrollSentinel {
  export type State = InfiniteScrollSentinelState
  export type Props = InfiniteScrollSentinelProps
}
