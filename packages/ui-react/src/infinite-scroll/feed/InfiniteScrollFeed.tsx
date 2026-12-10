'use client'
import type * as React from 'react'
import type { InfiniteScrollFeedState as CoreInfiniteScrollFeedState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { infiniteScrollParts } from '../root/InfiniteScrollRoot'

/**
 * The feed of articles: `aria-busy` while a side loads, and the Page Up, Page Down, Control + Home
 * and Control + End keys. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollFeed =
  infiniteScrollParts.Feed as unknown as React.ForwardRefExoticComponent<
    Omit<InfiniteScrollFeed.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface InfiniteScrollFeedState extends CoreInfiniteScrollFeedState {
  /**
   * Whether either side is loading.
   */
  loading: boolean
}

export interface InfiniteScrollFeedProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollFeedState
> {}

export namespace InfiniteScrollFeed {
  export type State = InfiniteScrollFeedState
  export type Props = InfiniteScrollFeedProps
}
