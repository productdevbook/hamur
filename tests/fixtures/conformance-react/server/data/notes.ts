import { defineHandler, refresh } from "hamur/server"
import { notes } from "../utils/k.ts"

export const k71List = defineHandler({ method: "GET", handler: () => [...notes] })

export const k71Add = defineHandler({
  handler(input: string) {
    notes.push(input)
    return notes.length
  },
})

export const k71AddFresh = defineHandler({
  async handler(input: string, { event }) {
    notes.push(input)
    await refresh(event, k71List)
    return notes.length
  },
})
