'use client'
import type * as React from 'react'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useInfiniteScrollSidePart } from '../utils/side'

/**
 * Renders its children only while its side loads, such as a spinner or skeletons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollLoading = function InfiniteScrollLoading(
  componentProps: InfiniteScrollLoading.Props,
) {
  return useInfiniteScrollSidePart('loading', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollLoading.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface InfiniteScrollLoadingState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollLoadingProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollLoadingState
> {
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
