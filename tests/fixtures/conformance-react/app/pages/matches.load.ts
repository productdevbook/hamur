import type { Load } from "hamur/app"
import { loadMatches } from "#server"

export const load = ((ctx) => {
  ctx.depends("matches:parent")
  return loadMatches()
}) satisfies Load
