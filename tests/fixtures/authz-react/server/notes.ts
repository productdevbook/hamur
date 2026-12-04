import { defineHandler, exposeDecisions, useStorage } from "hamur/server"

const note = { type: "Document", id: "note" } as const

export const readNote = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    await exposeDecisions(event, ["update"], [note])
    return "A note"
  },
})

export const toggleLock = defineHandler({
  authorize: { action: "view", resource: () => note },
  async handler(_input, { event }) {
    await useStorage().setItem("locked", !(await useStorage().getItem("locked")))
    await exposeDecisions(event, ["update"], [note])
    return true
  },
})
