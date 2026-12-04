import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"
import { schema } from "./utils/schema.ts"

const contact = schema<{ email: string; message: string }>(
  {
    type: "object",
    properties: { email: { type: "string" }, message: { type: "string" } },
    required: ["email", "message"],
  },
  (value) => {
    const { email, message } = value as { email?: unknown; message?: unknown }
    const issues = []
    if (typeof email !== "string" || !email.includes("@"))
      issues.push({ message: "Enter an email address", path: ["email"] })
    if (typeof message !== "string" || message.length < 10)
      issues.push({ message: "Write at least 10 characters", path: ["message"] })
    return issues.length ? { issues } : { value: { email: email as string, message: message as string } }
  },
)

export const sendContact = defineHandler({
  input: contact,
  handler({ email }, { event }) {
    event.log.info("contact message", { email })
    return redirect("/contact?sent")
  },
})
