import { redirect } from "hamur/app"
import { defineHandler } from "hamur/server"

const email = {
  "~standard": {
    version: 1 as const,
    vendor: "conformance",
    validate: (value: unknown) => {
      const address = (value as { email?: string }).email ?? ""
      return address.includes("@")
        ? { value: { email: address } }
        : { issues: [{ message: "Email is invalid", path: ["email"] }] }
    },
  },
}

export const k79Valid = defineHandler({ input: email, handler: (input: { email: string }) => `Valid ${input.email}` })

export const k79Go = defineHandler({
  handler(): string {
    throw redirect("/about")
  },
})

export const k79Big = defineHandler({ handler: () => "x".repeat(5000) })

export const k79File = defineHandler({
  handler: async (input: { upload: File }) => `File ${input.upload.name} ${(await input.upload.text()).length}`,
})
