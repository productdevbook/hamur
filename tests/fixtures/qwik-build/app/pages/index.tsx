import { component$, useSignal } from "@qwik.dev/core"
import Badge from "qwik-badge"
import { Editor } from "./_Editor.tsx"

/** The home page. */
export default component$(() => {
  const count = useSignal(0)
  return (
    <main>
      <p id="count">Count: {count.value}</p>
      <button onClick$={() => count.value++}>Add</button>
      <Badge label="new" />
      <Editor />
    </main>
  )
})
