'use client'
import type * as React from 'react'
import type {
  InfiniteScrollSide,
  InfiniteScrollStatePartState as CoreInfiniteScrollStatePartState,
} from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useInfiniteScrollSidePart } from '../utils/side'

/**
 * Renders its children only while its side's last load failed, such as a message beside the Trigger that retries.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollError = function InfiniteScrollError(
  componentProps: InfiniteScrollError.Props,
) {
  return useInfiniteScrollSidePart('error', componentProps, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollError.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface InfiniteScrollErrorState extends CoreInfiniteScrollStatePartState {
  /**
   * The side whose state the part shows.
   */
  side: InfiniteScrollSide
}

export interface InfiniteScrollErrorProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollErrorState
> {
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
