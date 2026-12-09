import type { Load } from "hamur/app"
import { loadK59Layout } from "#server"

export const load = ((ctx) => {
  ctx.depends("k59:all")
  return loadK59Layout()
}) satisfies Load
