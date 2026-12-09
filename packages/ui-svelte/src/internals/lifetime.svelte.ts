import { onDestroy } from 'svelte'

/** Whether the component that made it is destroyed, and what to tear down then. */
export interface Lifetime {
  readonly destroyed: boolean
  onTeardown(callback: () => void): void
}

/**
 * One `onDestroy` for the hooks of a component, which pass it on. Each `onDestroy` is an effect;
 * a list item that made one per hook created several effects for every item of the list.
 */
export function useLifetime(): Lifetime {
  const callbacks: (() => void)[] = []
  let destroyed = false
  onDestroy(() => {
    destroyed = true
    for (const callback of callbacks) {
      callback()
    }
  })
  return {
    get destroyed() {
      return destroyed
    },
    onTeardown(callback) {
      callbacks.push(callback)
    },
  }
}
