import { redirect } from "hamur/app"
import { createError, defineHandler, std } from "hamur/server"

const contacts = new Map([["ada", { id: "ada", name: "Ada Lovelace" }]])

const idInput = std.object({ id: std.string({ min: 1 }) })

const renameInput = std.object({ id: std.string({ min: 1 }), name: std.string({ min: 1 }) })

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
  handler({ id, name: given }) {
    const name = given.trim()
    if (!name) throw createError({ status: 400, message: "Enter a name" })
    if (!contacts.has(id)) throw createError({ status: 404, message: "Contact not found" })
    contacts.set(id, { id, name })
    return redirect(`/contacts/${id}`)
  },
})
