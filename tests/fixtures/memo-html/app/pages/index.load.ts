import type { Load } from "hamur/app"
import { getLookups, getUser } from "#server"

interface LayoutData {
  user: { runs: number }
  me: { hits: number }
}

export const load = (async ({ fetch, parent }) => {
  const [layout, user, me, lookups] = await Promise.all([
    parent<LayoutData>(),
    getUser(),
    fetch<{ hits: number }>("/api/me"),
    getLookups(),
  ])
  return { line: [layout.user.runs, user.runs, layout.me.hits, me.hits, ...lookups].join(" ") }
}) satisfies Load
