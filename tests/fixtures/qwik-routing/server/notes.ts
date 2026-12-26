import { createError } from "hamur/app"
import { defineHandler, fail } from "hamur/server"

export const addNote = defineHandler({
  handler: (input: { note?: string }) => ({ note: input.note ?? "" }),
})

export const checkNote = defineHandler({
  async handler({ note }: { note: string }) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    if (note === "broken") throw createError({ status: 503, message: "Closed" })
    if (note === "a") return fail(422, { issues: [{ path: ["note"], message: "Too short" }], values: { note } })
    return { note }
  },
})

export const updateNote = defineHandler({
  async handler({ note }: { note: string }) {
    await new Promise((resolve) => setTimeout(resolve, 200))
    return { note: "updated " + note }
  },
})
