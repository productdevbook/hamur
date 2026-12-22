import { defineHandler } from "hamur/server"
import { k80WithUser } from "../data/guards.ts"

export const loadK80 = defineHandler({
  method: "GET",
  middleware: [k80WithUser],
  handler: (_input, { context: { user } }) => ({ user: user.name, greeting: user.greet(), side: user.side }),
})
