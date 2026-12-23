import { getContext } from "svelte"
import { createSubscriber } from "svelte/reactivity"
import { linkPending } from "hamur/adapter"
import type { AppState } from "../contexts.ts"
import { LINK_KEY, APP_KEY, peekNavigation } from "../contexts.ts"
import type { Source } from "../store.ts"

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { readonly pending: boolean } {
  const href = getContext<(() => string) | undefined>(LINK_KEY)
  const app = getContext<Source<AppState> | undefined>(APP_KEY)?.get()
  const navigation = app?.navigation
  const subscribe = createSubscriber((update) => navigation?.subscribe(update) ?? (() => {}))
  return {
    get pending() {
      subscribe()
      return !!href && !!navigation && linkPending(href(), peekNavigation(navigation), app?.baseURL ?? "/")
    },
  }
}
