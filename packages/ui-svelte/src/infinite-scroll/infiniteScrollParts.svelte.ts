import { getContext, setContext, untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import { useView } from '../internals/primitive-form.svelte'
import { useInstance } from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }

const sentinelKey = Symbol('InfiniteScrollSentinel')

const queued = new WeakSet<AnyInstance>()

/**
 * Once the flush is over: the parts' bindings of a commit run after the Root's effect, and the
 * controller reads the Articles they register.
 */
function afterCommit(instance: AnyInstance) {
  if (queued.has(instance)) return
  queued.add(instance)
  queueMicrotask(() => {
    queued.delete(instance)
    if (!instance.destroyed) (instance.api as unknown as InfiniteScrollApi).afterRender()
  })
}

/** The controller reads the params after every commit of the Root. */
export function useInfiniteScrollRoot(
  instance: AnyInstance,
  _uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const snapshot = useView(instance, (view) => view.state.snapshot)
  $effect(() => {
    void [options(), snapshot.value]
    untrack(() => afterCommit(instance))
  })
  return restProps
}

/** An Article is one of its side's: keyed by its part id; its mount and unmount change the count. */
export function useInfiniteScrollArticle(slotProps: () => Props, rest: () => Props, uid: string) {
  const instance = useInstance('infinite-scroll')
  if (instance) {
    $effect(() => {
      afterCommit(instance)
      return () => afterCommit(instance)
    })
  }
  return { slot: () => ({ ...slotProps(), key: uid }), rest } satisfies Hooked
}

/** A Trigger or a state part is one of its side's: keyed by its part id. */
export function useInfiniteScrollKeyed(slotProps: () => Props, rest: () => Props, uid: string) {
  return { slot: () => ({ ...slotProps(), key: uid }), rest } satisfies Hooked
}

/** A Sentinel gives its side to the parts inside it. */
export function useInfiniteScrollSentinel(slotProps: () => Props, rest: () => Props, uid: string) {
  const side = () => slotProps().side ?? 'end'
  setContext(sentinelKey, side)
  return { slot: () => ({ ...slotProps(), key: uid }), rest } satisfies Hooked
}

/** A part of one side (Trigger, Loading, Error, End): its Sentinel's side, else its own. */
export function useInfiniteScrollSidePart(slotProps: () => Props, rest: () => Props, uid: string) {
  const sentinel = getContext<(() => string) | undefined>(sentinelKey)
  return {
    slot: () => {
      const props = slotProps()
      return { ...props, key: uid, side: sentinel ? sentinel() : props.side }
    },
    rest,
  } satisfies Hooked
}
