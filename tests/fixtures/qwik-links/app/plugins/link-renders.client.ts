import { addLinkResolver, definePlugin } from "hamur/app"

/** Counts, by target, the renders of each `Link` in the browser: a link's `to` passes the app's resolvers once per render. */
export default definePlugin((app) => {
  const renders: Record<string, number> = {}
  ;(window as { __linkRenders?: Record<string, number> }).__linkRenders = renders
  addLinkResolver(app, { resolve: (to) => ((renders[to] = (renders[to] ?? 0) + 1), to) })
})
