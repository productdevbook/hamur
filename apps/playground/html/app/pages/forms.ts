import { Form, Link, useAction, useData } from "@hamur/adapter-html"
import { addNote, clearNotes } from "#server"

export default function Forms(): string {
  const { notes } = useData<{ notes: string[] }>()
  const add = useAction(addNote)
  const clear = useAction(clearNotes)
  const failure = add.failure as { data: { text: string } } | undefined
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
