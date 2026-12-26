import { Suspense, h, onUnmounted, type VNode } from "vue"

export interface Painting {
  pending(boundary: object): void
  done(boundary: object): void
  settled(): Promise<void>
}

export function createPainting(): Painting {
  const pending = new Set<object>()
  const waiting: Array<() => void> = []
  return {
    pending: (boundary) => void pending.add(boundary),
    done(boundary) {
      pending.delete(boundary)
      if (pending.size === 0) for (const resolve of waiting.splice(0)) resolve()
    },
    settled: () => (pending.size === 0 ? Promise.resolve() : new Promise((resolve) => void waiting.push(resolve))),
  }
}

export function usePageSuspense(painting: Painting) {
  const boundary = {}
  onUnmounted(() => painting.done(boundary))
  return (entry: VNode) =>
    h(
      Suspense,
      { onPending: () => painting.pending(boundary), onResolve: () => painting.done(boundary) },
      { default: () => entry },
    )
}
