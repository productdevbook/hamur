import { For } from "solid-js"
import { useAction, useAsyncData } from "@hamur/adapter-solid"
import { k71Add, k71AddFresh, k71List } from "#server"

export default function K71() {
  const { data } = useAsyncData(k71List)
  const add = useAction(k71Add)
  const fresh = useAction(k71AddFresh)
  const notes = () => data() ?? []
  return (
    <main>
      <h1>K71</h1>
      <ul>
        <For each={notes()}>{(note) => <li>{note}</li>}</For>
      </ul>
      <p>{`Notes: ${notes().length}`}</p>
      <button type="button" onClick={() => void add.run("plain")}>
        Add note
      </button>
      <button type="button" onClick={() => void fresh.run("fresh")}>
        Add fresh note
      </button>
    </main>
  )
}
