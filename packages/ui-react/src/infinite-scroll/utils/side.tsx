'use client'
import * as React from 'react'
import type { InfiniteScrollSide } from '@hamur/ui-core'
import { infiniteScrollPrimitive } from '@hamur/ui-dom/infinite-scroll'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

/** The side of the Sentinel a part is placed in, which wins over the part's own `side`. */
export const SentinelSideContext = React.createContext<InfiniteScrollSide | undefined>(undefined)

/** The Root's instance; a part outside a Root throws. */
export const useInfiniteScrollInstance = () =>
  useRootInstance(instanceContext(infiniteScrollPrimitive), 'InfiniteScroll')

/** A part of one side (Trigger, Loading, Error, End): its Sentinel's side, else its own. */
export function useInfiniteScrollSidePart(slot: string, props: object, tag: string) {
  const instance = useInfiniteScrollInstance()
  const sentinel = React.useContext(SentinelSideContext)
  const partKey = React.useId()
  const own = { ...(props as UsePartProps), partKey }
  return usePart(instance, slot, sentinel ? { ...own, side: sentinel } : own, tag)
}
