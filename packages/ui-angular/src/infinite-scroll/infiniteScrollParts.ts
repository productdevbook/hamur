import {
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { Provider } from '@angular/core'
import type {
  InfiniteScrollActions,
  InfiniteScrollLoadDetails,
  InfiniteScrollSide,
} from '@hamur/ui-core'
import { infiniteScrollPrimitive } from '@hamur/ui-dom/infinite-scroll'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import { injectModel } from '../internals/instanceModel'
import { newKey } from '../internals/ids'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { INFINITE_SCROLL_SENTINEL } from './context'
import type { InfiniteScrollSentinelContextValue } from './context'

interface Owner {
  [member: string]: any
}
/** An input that keeps the default for `undefined`, as a destructured prop does. */
export const toThreshold = (value: unknown) => (value === undefined ? 300 : numberAttribute(value))
export const toMaxAutoLoads = (value: unknown) =>
  value === undefined ? Infinity : numberAttribute(value)

const apiOf = (root: Root) => instanceOf(root).api as unknown as InfiniteScrollApi

const statuses = new WeakMap<HTMLElement, HTMLElement>()

/**
 * The Root takes the load callback as an input, tells the controller of every commit after the
 * parts have bound, and renders the status region as its last child.
 */
export function injectInfiniteScrollRoot(owner: Owner): PartHooks {
  const root = injectRoot(infiniteScrollPrimitive)
  const status = injectSlotElement(root, 'status', 'div')
  statuses.set(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, status.element)
  const snapshot = injectModel(root, (state) => state.snapshot)
  afterRenderEffect({
    read: () => {
      void snapshot()
      void root.options!()
      untracked(() => apiOf(root).afterRender())
    },
  })
  return {
    root,
    options: () => ({
      onLoadMore: (details: InfiniteScrollLoadDetails) => owner.onLoadMore()?.(details),
    }),
  }
}

/** `loadMore(side)` and `reset()`, as `actionsRef` gives them. */
export function injectInfiniteScrollActions(): InfiniteScrollActions {
  const root = injectRoot(infiniteScrollPrimitive)
  return {
    loadMore: (side = 'end') => {
      apiOf(root).controller.loadMore(side, 'imperative-action')
    },
    reset: () => apiOf(root).controller.reset(),
  }
}

export const appendInfiniteScrollStatus = (host: HTMLElement) =>
  host.appendChild(statuses.get(host)!)

const scheduled = new WeakSet<Root>()

/** An Article mounted or unmounted, which does not render the Root: the controller hears of it once the change is done. */
function articlesChanged(root: Root) {
  if (scheduled.has(root)) return
  scheduled.add(root)
  queueMicrotask(() => {
    scheduled.delete(root)
    if (root.instance && !root.instance.destroyed) apiOf(root).afterRender()
  })
}

export function injectInfiniteScrollArticle(_owner: Owner): PartHooks {
  const root = injectRoot(infiniteScrollPrimitive)
  const key = newKey()
  return {
    root,
    props: () => ({ key }),
    bound: () => {
      articlesChanged(root)
      return () => articlesChanged(root)
    },
  }
}

export const provideInfiniteScrollSentinel: Provider = {
  provide: INFINITE_SCROLL_SENTINEL,
  useFactory: () => ({}) as InfiniteScrollSentinelContextValue,
}

/** The Sentinel gives the parts inside it its side. */
export function injectInfiniteScrollSentinel(owner: { side(): InfiniteScrollSide }): PartHooks {
  const root = injectRoot(infiniteScrollPrimitive)
  const key = newKey()
  inject(INFINITE_SCROLL_SENTINEL).side = computed(() => owner.side())
  return { root, props: () => ({ key }) }
}

/** A part of a side: the side of the Sentinel it is in, else its own. */
function injectSidePart(
  owner: { side(): InfiniteScrollSide | undefined },
  fallback: InfiniteScrollSide,
): PartHooks {
  const root = injectRoot(infiniteScrollPrimitive)
  const sentinel = inject(INFINITE_SCROLL_SENTINEL, { optional: true })
  const key = newKey()
  const side = computed(() => sentinel?.side?.() ?? owner.side() ?? fallback)
  return { root, props: () => ({ key, side: side() }) }
}

export const injectInfiniteScrollTrigger = (owner: Owner) => injectSidePart(owner as never, 'end')
export const injectInfiniteScrollLoading = (owner: Owner) => injectSidePart(owner as never, 'end')
export const injectInfiniteScrollError = (owner: Owner) => injectSidePart(owner as never, 'end')
export const injectInfiniteScrollEnd = (owner: Owner) => injectSidePart(owner as never, 'end')
