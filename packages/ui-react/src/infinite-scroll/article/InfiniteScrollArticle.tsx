'use client'
import * as React from 'react'
import type { InfiniteScrollArticleState as CoreInfiniteScrollArticleState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useInfiniteScrollInstance } from '../utils/side'

/**
 * One item of the feed. Holds the feed's single Tab stop when it last held focus. Name it with
 * `aria-labelledby` pointing at its title.
 * Renders an `<article>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollArticle = function InfiniteScrollArticle(
  componentProps: InfiniteScrollArticle.Props,
) {
  const instance = useInfiniteScrollInstance()
  const partKey = React.useId()
  return usePart(instance, 'article', { ...(componentProps as UsePartProps), partKey }, 'article')
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollArticle.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface InfiniteScrollArticleState extends CoreInfiniteScrollArticleState {
  /**
   * The article's 0-based place among the loaded items, when given.
   */
  index: number | undefined
}

export interface InfiniteScrollArticleProps extends BaseUIComponentProps<
  'article',
  InfiniteScrollArticleState
> {
  /**
   * The article's 0-based place among the loaded items. Its order among the mounted Articles when
   * omitted; required with a Virtualizer.
   */
  index?: number | undefined
}

export namespace InfiniteScrollArticle {
  export type State = InfiniteScrollArticleState
  export type Props = InfiniteScrollArticleProps
}
