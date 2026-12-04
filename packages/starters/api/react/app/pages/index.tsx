import { useState, type FormEvent } from "react"
import { useData, useHead } from "@hamur/adapter-react"
import type { Note } from "../../shared/note.ts"
import { addNote } from "#server"

export default function Notes() {
  const [notes, setNotes] = useState<Note[]>(useData<Note[]>())
  const [text, setText] = useState("")
  const [error, setError] = useState<string>()
  useHead({ title: "Notes" })

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(undefined)
    try {
      const note = await addNote({ text })
      setNotes((current) => [note, ...current])
      setText("")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <main>
      <h1>{"{{name}}"}</h1>
      <p>
        <code>GET /api/notes</code>, <code>GET /api/notes/:id</code> and <code>POST /api/notes</code> are in{" "}
        <code>server/notes.ts</code>.
      </p>
      <form onSubmit={(event) => void submit(event)}>
        <input
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="A note"
          required
          maxLength={500}
        />
        <button type="submit">Add</button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      <ul>
        {notes.map((note) => (
          <li key={note.id}>{note.text}</li>
        ))}
      </ul>
    </main>
  )
}
