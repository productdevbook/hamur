import { useState } from "react"
import { Form, usePreventNavigate } from "@hamur/adapter-react"
import { addPost } from "#server"

export default function NewPost() {
  const [title, setTitle] = useState("")
  usePreventNavigate(() => title !== "")
  return (
    <main>
      <h1>New post</h1>
      <Form action={addPost}>
        <input name="title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <button>Publish</button>
      </Form>
    </main>
  )
}
