import type { Accessor } from "solid-js"
import { useContext } from "solid-js"
import { linkPending } from "hamur/adapter"
import { AppContext as AppStateContext, LinkHrefContext } from "../contexts.ts"
import { navigationSignal } from "./peek-navigation.ts"

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `pending` is false anywhere else. */
export function useLinkStatus(): { pending: Accessor<boolean> } {
  const href = useContext(LinkHrefContext)
  const base = useContext(AppStateContext)
  const navigation = base ? navigationSignal(true) : undefined
  return { pending: () => !!href && !!navigation && linkPending(href(), navigation(), base?.().baseURL) }
}
