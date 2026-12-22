import { Form, Link, useAction, useData, read } from "@hamur/adapter-html"
import { addNote, clearNotes, listNotes } from "#server"

export const reads = { notes: read(listNotes) }

export default function Forms(): string {
  const { notes } = useData(reads)
  const add = useAction(addNote)
  const clear = useAction(clearNotes)
  const { failure } = add
  return `<main>
  <h1>Forms</h1>
  <ul>${notes.map((note) => `<li>${note}</li>`).join("")}</ul>
  ${Form({ action: addNote }, '<input name="text"><button>Add</button>')}
  ${Form({ action: clearNotes }, "<button>Clear</button>")}
  ${failure ? `<p>${failure.data.text}</p>` : ""}
  ${typeof add.state === "string" ? `<p>${add.state}</p>` : ""}
  ${typeof clear.state === "string" ? `<p>${clear.state}</p>` : ""}
  <nav>${Link({ to: "/", children: "Home" })}</nav>
</main>`
}
