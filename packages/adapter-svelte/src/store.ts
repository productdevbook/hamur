import { createSubscriber } from "svelte/reactivity"

export interface Source<T> {
  get(): T
  set(value: T): void
  subscribe(listener: () => void): () => void
}

export function createSource<T>(initial: T): Source<T> {
  let value = initial
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set(next) {
      value = next
      for (const listener of [...listeners]) listener()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function track<T>(source: Source<T>): () => T {
  const subscribe = createSubscriber((update) => source.subscribe(update))
  return () => {
    subscribe()
    return source.get()
  }
}
