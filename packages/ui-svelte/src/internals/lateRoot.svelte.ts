import { untrack } from 'svelte'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

/**
 * Svelte runs a parent's attachment before its children's, so a root whose runtime measures or
 * counts what its parts register (a row's Items, a timer's Segments) attaches from an effect
 * instead, as React's layout effect does: the parts have registered by then.
 */
export function attachRootAfterParts(instance: AnyInstance) {
  if (instance.host.env === 'server') return
  const api = instance.api as unknown as { attachRoot(...args: unknown[]): () => void }
  const attach = api.attachRoot
  let root = $state.raw<unknown[] | null>(null)
  api.attachRoot = (...args) => {
    root = args
    return () => (root = null)
  }
  $effect(() => {
    const args = root
    return args ? untrack(() => attach(...args)) : undefined
  })
}
