import { createMemo, createSignal, onCleanup, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'

/**
 * A value of the instance's state and options that also reads signals (a part's props): it follows
 * both, where `useSelect` follows the instance only.
 */
export function useDerived<T>(
  instance: AnyInstance,
  select: (state: any, options: any) => T,
): () => T {
  const [stamp, bump] = createSignal(0, { ownedWrite: true })
  if (!isServer) {
    onCleanup(
      instance.watch((tracker) => {
        const view = instance.view(tracker)
        untrack(() => select(view.state, view.options))
        bump((count) => count + 1)
      }),
    )
  }
  // The server makes the memo too: the hydration ids count the owners.
  return createMemo(() => {
    stamp()
    return select(instance.state, instance.options)
  })
}
