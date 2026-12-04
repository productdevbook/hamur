import { defineHandler, fail } from "hamur/server"

const notes: string[] = []

export const listNotes = defineHandler({ method: "GET", handler: () => [...notes] })

export const addNote = defineHandler({
  handler(input: { text?: string }) {
    const text = (input.text ?? "").trim()
    if (!text) return fail(422, { text: "Text is required" })
    notes.push(text)
    return `Added: ${text}`
  },
})

export const clearNotes = defineHandler({
  handler() {
    notes.length = 0
    return "Cleared"
  },
})
