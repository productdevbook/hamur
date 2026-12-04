import { defineHandler } from "hamur/server"
import { requireUser } from "./utils/auth.ts"

export const getProfile = defineHandler({
  method: "GET",
  async handler(_input: unknown, { event }) {
    return { name: await requireUser(event) }
  },
})
