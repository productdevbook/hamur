import { defineHandler, fail } from "hamur/server"
import * as z from "zod"

export const subscribe = defineHandler({
  input: z.object({ email: z.string(), plan: z.string() }),
  handler({ email, plan }) {
    if (email.endsWith("@example.com")) return fail(400, { message: "Use your own address", values: { email, plan } })
    return { subscribed: email }
  },
})
