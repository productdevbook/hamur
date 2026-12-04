import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

const subscription = schema<{ email: string }>(
  { type: "object", properties: { email: { type: "string" } }, required: ["email"] },
  (value) => {
    const email = (value as { email?: unknown } | undefined)?.email
    return typeof email === "string" && email.includes("@")
      ? { value: { email } }
      : { issues: [{ message: "Enter an email address", path: ["email"] }] }
  },
)

export const subscribe = defineHandler({
  input: subscription,
  handler({ email }, { event }) {
    event.log.info("subscribed", { email })
    return redirect("/subscribe?done")
  },
})
