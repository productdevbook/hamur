import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { InfiniteScrollFeedState as CoreInfiniteScrollFeedState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { infiniteScrollParts } from './InfiniteScrollRoot'

/**
 * The feed of articles: `aria-busy` while a side loads, and the Page Up, Page Down, Control + Home
 * and Control + End keys. Name it with `aria-label` or `aria-labelledby`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollFeed(props: InfiniteScrollFeedProps): JSX.Element {
  return createComponent(infiniteScrollParts.Feed, props as never)
}

export interface InfiniteScrollFeedState extends CoreInfiniteScrollFeedState {
  /**
   * Whether either side is loading.
   */
  loading: boolean
}

export interface InfiniteScrollFeedProps
  extends
    PartProps<InfiniteScrollFeedState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace InfiniteScrollFeed {
  export type State = InfiniteScrollFeedState
  export type Props = InfiniteScrollFeedProps
}
