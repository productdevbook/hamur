import { createContext, createUniqueId, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { InfiniteScrollSide } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { infiniteScrollPrimitive } from '@hamur/ui-dom/infinite-scroll'
import { withProps } from '../internals/withProps'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'

export const SentinelSideContext = createContext<(() => InfiniteScrollSide) | null>(null)

/** Tells each Root that an Article mounted or unmounted, so it runs `afterRender` once they are bound. */
export const articleNotifiers = new WeakMap<AnyInstance, () => void>()

export const useInfiniteScrollInstance = () =>
  useRootInstance(infiniteScrollPrimitive, 'InfiniteScroll')

/** A part that its side can hold more than one of: keyed, and on its Sentinel's side inside one. */
export function useInfiniteScrollSidePart(slot: string, props: object, tag: string): JSX.Element {
  const instance = useInfiniteScrollInstance()
  const sentinel = useContext(SentinelSideContext)
  return usePart(
    instance,
    slot,
    withProps(props, {
      key: { value: createUniqueId(), enumerable: true },
      ...(sentinel ? { side: { get: sentinel, enumerable: true } } : {}),
    }) as UsePartProps,
    tag,
  )
}
