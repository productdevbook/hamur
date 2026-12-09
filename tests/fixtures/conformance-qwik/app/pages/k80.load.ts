import type { Load } from "hamur/app"
import { k80User } from "../k80-context.ts"

export const load = ((ctx) => {
  const user = ctx.context.get(k80User)
  return { user: user.name, greeting: user.greet(), side: user.side }
}) satisfies Load
