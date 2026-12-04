import { createSignal } from "solid-js"
import { getPost } from "#server"

export default function Functions() {
  const [title, setTitle] = createSignal("none")
  return (
    <main>
      <h1>Functions</h1>
      <button type="button" onClick={async () => setTitle((await getPost("hello")).title)}>
        Call getPost
      </button>
      <p>Title: {title()}</p>
    </main>
  )
}
