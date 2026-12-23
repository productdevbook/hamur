import { redirect } from "hamur/app"
import { defineHandler, std } from "hamur/server"

const subscription = std.object({ email: std.string({ pattern: /@/ }) })

export const subscribe = defineHandler({
  input: subscription,
  handler({ email }, { event }) {
    event.log.info("subscribed", { email })
    return redirect("/subscribe?done")
  },
})
