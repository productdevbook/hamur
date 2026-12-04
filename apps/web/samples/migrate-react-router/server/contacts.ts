import { redirect } from "hamur/app"
import { createError, defineHandler } from "hamur/server"
import { schema } from "./schema.ts"

const contacts = new Map([["ada", { id: "ada", name: "Ada Lovelace" }]])

const idInput = schema<{ id: string }>(
  { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
  (value) => {
    const id = (value as { id?: unknown } | undefined)?.id
    return typeof id === "string" && id
      ? { value: { id } }
      : { issues: [{ message: "An id is required", path: ["id"] }] }
  },
)

const renameInput = schema<{ id: string; name: string }>(
  { type: "object", properties: { id: { type: "string" }, name: { type: "string" } }, required: ["id", "name"] },
  (value) => {
    const { id, name } = (value ?? {}) as { id?: unknown; name?: unknown }
    if (typeof id !== "string" || !id) return { issues: [{ message: "An id is required", path: ["id"] }] }
    return typeof name === "string" && name.trim()
      ? { value: { id, name: name.trim() } }
      : { issues: [{ message: "Enter a name", path: ["name"] }] }
  },
)

export const getContact = defineHandler({
  method: "GET",
  input: idInput,
  handler({ id }) {
    const contact = contacts.get(id)
    if (!contact) throw createError({ status: 404, message: "Contact not found" })
    return contact
  },
})

export const renameContact = defineHandler({
  input: renameInput,
  handler({ id, name }) {
    if (!contacts.has(id)) throw createError({ status: 404, message: "Contact not found" })
    contacts.set(id, { id, name })
    return redirect(`/contacts/${id}`)
  },
})
