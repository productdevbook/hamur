import type { Load } from "hamur/app"

export const load = (async ({ parent }) => {
  const { value } = await parent<{ value: string }>()
  return { chained: `${value} then child` }
}) satisfies Load
