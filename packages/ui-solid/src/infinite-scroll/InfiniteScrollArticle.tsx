import { createUniqueId, onSettled } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { InfiniteScrollArticleState as CoreInfiniteScrollArticleState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import { articleNotifiers, useInfiniteScrollInstance } from './context'

/**
 * One item of the feed. Holds the feed's single Tab stop when it last held focus. Name it with
 * `aria-labelledby` pointing at its title.
 * Renders an `<article>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollArticle(props: InfiniteScrollArticleProps): JSX.Element {
  const instance = useInfiniteScrollInstance()
  const notify = articleNotifiers.get(instance)
  onSettled(() => {
    notify?.()
    return notify
  })
  return usePart(
    instance,
    'article',
    withProps(props, { key: { value: createUniqueId(), enumerable: true } }) as UsePartProps,
    'article',
  )
}

export interface InfiniteScrollArticleState extends CoreInfiniteScrollArticleState {
  /**
   * The article's 0-based place among the loaded items, when given.
   */
  index: number | undefined
}

export interface InfiniteScrollArticleProps
  extends
    PartProps<InfiniteScrollArticleState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
