import { sendMail } from "@hamur/mail/server"
import { defineHandler } from "hamur/server"
import { byAddress, byIp } from "./limits.ts"
import { schema } from "./schema.ts"

const signUpInput = schema<{ name: string; email: string }>((value) => {
  const { name, email } = (value ?? {}) as { name?: unknown; email?: unknown }
  if (typeof name !== "string" || name.trim() === "" || name.length > 80 || /[\x00-\x1f\x7f]/.test(name))
    return "Enter your name"
  if (typeof email !== "string" || email.length > 254 || !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email))
    return "Enter a valid email address"
  return { name: name.trim(), email: email.trim().toLowerCase() }
})

export const signUp = defineHandler({
  route: "/sign-up",
  method: "POST",
  middleware: [byIp, byAddress],
  input: signUpInput,
  async handler({ name, email }) {
    await sendMail({ to: email, subject: "Welcome to Acme", template: "Welcome", props: { name } })
    return { sent: true }
  },
})
