import { useContext } from "preact/hooks"
import { linkPending } from "hamur/adapter"
import { RootContext, LinkHrefContext } from "../contexts.ts"
import { useNavigationOf } from "./peek-navigation.ts"

const NOT_PENDING = { pending: false }

/** Inside a `Link`'s children, whether a navigation to that link is in flight; `{ pending: false }` anywhere else. */
export function useLinkStatus(): { pending: boolean } {
  const href = useContext(LinkHrefContext)
  const baseURL = useContext(RootContext).baseURL
  const state = useNavigationOf(true)
  return href !== null && linkPending(href, state, baseURL) ? { pending: true } : NOT_PENDING
}
