import { defineHandler } from "hamur/server"
import { auth } from "./guards/auth.ts"
import { schema } from "./utils/schema.ts"

const newNote = schema<{ text: string }>(
  { type: "object", properties: { text: { type: "string", minLength: 1 } }, required: ["text"] },
  (value) => {
    const text = (value as { text?: unknown } | undefined)?.text
    return typeof text === "string" && text
      ? { value: { text } }
      : { issues: [{ message: "A note needs text", path: ["text"] }] }
  },
)

export const addNote = defineHandler({
  input: newNote,
  middleware: [auth],
  handler({ text }, { context, clientContext }) {
    return { author: context.user, locale: String(clientContext.locale ?? "?"), text }
  },
})
