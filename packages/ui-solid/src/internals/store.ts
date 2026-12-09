import { createSignal, onCleanup } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { Store } from '@hamur/ui-core'

/**
 * Bridges a `core` or `dom` store: a signal that follows `selector(store.state)`, written from the
 * store's listener (no `ownedWrite`: the listener must not fire from a memo or an effect's
 * compute, so a controller never notifies from one; BN-195, As built, 1). Unsubscribes with the
 * owner.
 */
export function useStore<State extends object, Selected = State>(
  store: Store<State>,
  selector: (state: State) => Selected = (state) => state as unknown as Selected,
  equals: (a: Selected, b: Selected) => boolean = Object.is,
): Accessor<Selected> {
  const [value, setValue] = createSignal<Selected>(() => selector(store.state), { equals })
  const unsubscribe = store.subscribe((state) => {
    setValue(() => selector(state))
  })
  onCleanup(unsubscribe)
  return value
}
