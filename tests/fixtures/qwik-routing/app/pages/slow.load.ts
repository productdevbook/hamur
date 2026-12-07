import type { Load } from "hamur/app"

export const load = (async () => {
  await new Promise((resolve) => setTimeout(resolve, 1500))
  return { done: true }
}) satisfies Load
