import { createError, defineHandler, getRouterParam, readValidatedBody, useStorage } from "hamur/server"

const note = (value: unknown) => {
  const { text } = value as { text?: unknown }
  if (typeof text !== "string" || !text) throw new Error("text is required")
  return { text }
}

export const addNote = defineHandler({
  route: "/api/notes",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    const { text } = await readValidatedBody(event, note)
    const id = crypto.randomUUID()
    await useStorage("data").setItem(`notes:${id}`, { text })
    return { id, text }
  },
})

export const listNotes = defineHandler({
  route: "/api/notes",
  method: "GET",
  raw: true,
  async handler() {
    const keys = await useStorage("data").getKeys("notes")
    return { count: keys.length }
  },
})

export const getNote = defineHandler({
  route: "/api/notes/:id",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    const found = await useStorage("data").getItem(`notes:${getRouterParam(event, "id")}`)
    if (!found) throw createError({ status: 404, message: "Note not found" })
    return found
  },
})
