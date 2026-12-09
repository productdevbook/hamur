'use client'
import * as React from 'react'
import type {
  InfiniteScrollSentinelState as CoreInfiniteScrollSentinelState,
  InfiniteScrollSide,
  InfiniteScrollSideStatus,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { SentinelSideContext, useInfiniteScrollInstance } from '../utils/side'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

/**
 * The edge a side loads from when the user nears it, placed before the Feed (start) or after it
 * (end), and the container of that side's Trigger, Loading, Error and End.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollSentinel = function InfiniteScrollSentinel(
  componentProps: InfiniteScrollSentinel.Props,
) {
  const instance = useInfiniteScrollInstance()
  const side = componentProps.side ?? 'end'
  const partKey = React.useId()
  const element = usePart(
    instance,
    'sentinel',
    { ...(componentProps as UsePartProps), partKey },
    'div',
  )
  return <SentinelSideContext.Provider value={side}>{element}</SentinelSideContext.Provider>
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollSentinel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface InfiniteScrollSentinelProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollSentinelState
> {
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
