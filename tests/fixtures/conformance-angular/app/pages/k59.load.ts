import type { Load } from "hamur/app"
import { loadK59 } from "#server"

export const load = ((ctx) => {
  ctx.depends("k59:a", "k59:all")
  return loadK59()
}) satisfies Load
