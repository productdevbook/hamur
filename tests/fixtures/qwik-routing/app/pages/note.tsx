import { component$ } from "@qwik.dev/core"
import { Form } from "@hamur/adapter-qwik"
import { addNote } from "#server"

export default component$(() => (
  <main>
    <h1>Note page</h1>
    <Form id="note-form" action={addNote} instance="one" reset>
      <input name="note" value="hello" />
      <button type="submit">Add note</button>
    </Form>
  </main>
))
