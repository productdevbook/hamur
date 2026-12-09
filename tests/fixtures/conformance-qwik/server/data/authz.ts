import { defineHandler, exposeDecisions, useStorage } from "hamur/server"

const note = { type: "Document", id: "k81" } as const

export const k81Read = defineHandler({
  method: "GET",
  async handler(_input, { event }) {
    await exposeDecisions(event, ["update"], [note])
    return "K81 note"
  },
})

export const k81Toggle = defineHandler({
  authorize: { action: "view", resource: () => note },
  async handler(_input, { event }) {
    const locked = !(await useStorage("k81").getItem("k81:locked"))
    await useStorage("k81").setItem("k81:locked", locked)
    await exposeDecisions(event, ["update"], [note])
    return locked
  },
})
