import { defineHandler, subscribe } from "hamur/server"
import { schema } from "./schema.ts"

export interface DocumentEvent {
  kind: "renamed"
  title: string
}

const documentInput = schema<{ id: string }>((value) => {
  const { id } = (value ?? {}) as { id?: unknown }
  return typeof id === "string" && id ? { value: { id } } : { issues: [{ message: "id is required", path: ["id"] }] }
})

export const documentEvents = defineHandler({
  live: true,
  input: documentInput,
  authorize: { action: "view", resource: (input) => ({ type: "Document", id: input.id }) },
  async *handler({ id }, { signal }) {
    const messages = subscribe(`doc:${id}`, { signal })
    yield null
    for await (const message of messages) yield message as DocumentEvent
  },
})
