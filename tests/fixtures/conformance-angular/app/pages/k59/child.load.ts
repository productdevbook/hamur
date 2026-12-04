import type { Load } from "hamur/app"
import { loadK59Child } from "#server"

export const load = ((ctx) => {
  ctx.depends("k59:b", "k59:all")
  return loadK59Child()
}) satisfies Load
