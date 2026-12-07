import { defineHandler } from "hamur/server"

export const addNote = defineHandler({
  handler: (input: { note?: string }) => ({ note: input.note ?? "" }),
})
