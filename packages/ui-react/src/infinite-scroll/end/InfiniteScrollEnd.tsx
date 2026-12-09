'use client'
import type * as React from 'react'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useInfiniteScrollSidePart } from '../utils/side'

/**
 * Renders its children only when its side has no more to load, such as "No more posts", or "No results" for an empty feed.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollEnd = function InfiniteScrollEnd(
  componentProps: InfiniteScrollEnd.Props,
) {
  return useInfiniteScrollSidePart('end', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollEnd.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface InfiniteScrollEndState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollEndProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollEndState
> {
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
