import type { Load } from "hamur/app"

export const load = (async () => {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return { note: "slot slow data" }
}) satisfies Load
