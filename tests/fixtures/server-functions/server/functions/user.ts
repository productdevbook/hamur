import { defineHandler } from "hamur/server"

const publicUser = {
  "~standard": {
    version: 1 as const,
    vendor: "fixture",
    validate(value: unknown) {
      const { id, name } = value as { id: number; name: string }
      return { value: { id, name } }
    },
  },
}

export const getUser = defineHandler({
  method: "GET",
  output: publicUser,
  handler: () => ({ id: 1, name: "Ada", passwordHash: "PASSWORD_HASH_MARK" }),
})
