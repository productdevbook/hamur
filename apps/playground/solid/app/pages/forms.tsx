import { For } from "solid-js"
import { Form, Link, useAction, useData, read } from "@hamur/adapter-solid"
import { addNote, clearNotes, listNotes } from "#server"

export const reads = { notes: read(listNotes) }

export default function Forms() {
  const data = useData(reads)
  const add = useAction(addNote)
  const clear = useAction(clearNotes)
  const failure = add.failure
  return (
    <main>
      <h1>Forms</h1>
      <ul>
        <For each={data().notes}>{(note) => <li>{note}</li>}</For>
      </ul>
      <Form action={addNote}>
        <input name="text" />
        <button>Add</button>
      </Form>
      <Form action={clearNotes}>
        <button>Clear</button>
      </Form>
      {add.pending() ? <p>Saving…</p> : null}
      {failure() ? <p>{failure()!.data.text}</p> : null}
      {typeof add.state() === "string" ? <p>{add.state()}</p> : null}
      {typeof clear.state() === "string" ? <p>{clear.state()}</p> : null}
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
