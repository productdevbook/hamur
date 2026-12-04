import { Form, useAction, useAsyncData } from "@hamur/adapter-html"
import { k71Add, k71AddFresh, k71List } from "#server"

export default function K71(): string {
  const notes = useAsyncData(k71List).data ?? []
  useAction(k71Add)
  useAction(k71AddFresh)
  const items = notes.map((note) => `<li>${JSON.stringify(note)}</li>`).join("")
  return `<main><h1>K71</h1><ul>${items}</ul><p>Notes: ${notes.length}</p>${Form({ action: k71Add }, '<input type="hidden" name="note" value="plain"><button>Add note</button>')}${Form({ action: k71AddFresh }, '<input type="hidden" name="note" value="fresh"><button>Add fresh note</button>')}</main>`
}
