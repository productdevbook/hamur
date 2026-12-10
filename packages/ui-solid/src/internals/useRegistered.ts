import { createRenderEffect, onCleanup, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import { register } from '@hamur/ui-dom/primitive/index'

/** Registers `id` with a part's handle now and whenever it changes, until the owner is disposed. */
export function useRegistered(
  handle: () => Parameters<typeof register>[0],
  id: () => string | undefined,
) {
  let unregister = register(untrack(handle), untrack(id))
  onCleanup(() => unregister())
  if (!isServer) {
    createRenderEffect(
      id,
      (next) => {
        unregister()
        unregister = register(untrack(handle), next)
      },
      { defer: true, transparent: true },
    )
  }
}
