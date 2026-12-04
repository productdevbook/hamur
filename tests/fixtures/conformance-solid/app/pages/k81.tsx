import { Show } from "solid-js"
import { useAction, useAsyncData } from "@hamur/adapter-solid"
import { can } from "hamur/app"
import { k81Read, k81Toggle } from "#server"

export default function K81() {
  const { data } = useAsyncData(k81Read)
  const toggle = useAction(k81Toggle)
  const allowed = () => {
    toggle.state()
    return can("update", { type: "Document", id: "k81" })
  }
  return (
    <main>
      <h1>K81</h1>
      <p>{`K81 note: ${data() ?? "none"}`}</p>
      <p>{`K81 locked: ${toggle.state() ?? "none"}`}</p>
      <Show when={allowed()}>
        <p>
          <button type="button">K81 Rename</button>
        </p>
      </Show>
      <p>
        <button type="button" onClick={() => void toggle.run()}>
          K81 Toggle lock
        </button>
      </p>
    </main>
  )
}
