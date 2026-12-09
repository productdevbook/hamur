import { defineHandler } from "hamur/server"

const schema = {
  "~standard": {
    version: 1 as const,
    vendor: "conformance",
    validate: (value: unknown) => {
      const email = (value as { email?: string }).email ?? ""
      return email.endsWith(".com") ? { value } : { issues: [{ message: "Email is invalid", path: ["email"] }] }
    },
  },
}

export const actionSignup = defineHandler({
  method: "POST",
  input: schema,
  async handler() {
    return { ok: true }
  },
})
