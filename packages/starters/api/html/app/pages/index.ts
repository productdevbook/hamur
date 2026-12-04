import { useData, useHead } from "@hamur/adapter-html"
import { escapeHtml } from "../../shared/html.ts"
import type { Note } from "../../shared/note.ts"

export default function Notes(): string {
  const notes = useData<Note[]>()
  useHead({ title: "Notes" })
  return `<main>
  <h1>{{name}}</h1>
  <p><code>GET /api/notes</code>, <code>GET /api/notes/:id</code> and <code>POST /api/notes</code> are in <code>server/notes.ts</code>.</p>
  <form data-note-form>
    <input name="text" placeholder="A note" required maxlength="500">
    <button type="submit">Add</button>
  </form>
  <p role="alert" data-note-error hidden></p>
  <ul data-notes>${notes.map((note) => "<li>" + escapeHtml(note.text) + "</li>").join("")}</ul>
</main>`
}
