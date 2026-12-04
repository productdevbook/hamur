import { Show } from "solid-js"
import { Link, useBlocker } from "@hamur/adapter-solid"

const dirty = () => (globalThis.document?.querySelector<HTMLTextAreaElement>('[name="k60-note"]')?.value ?? "") !== ""

export default function K60Dirty() {
  const blocker = useBlocker(dirty)
  return (
    <main>
      <h1>K60 dirty</h1>
      <form>
        <textarea name="k60-note" />
      </form>
      <p>
        <Link to="/about">K60 dirty leave</Link>
      </p>
      <Show when={blocker().state === "blocked"}>
        <div role="dialog">
          <p>{`Unsaved changes. Leave for ${blocker().location?.path}?`}</p>
          <button type="button" onClick={() => blocker().reset()}>
            Stay
          </button>
          <button type="button" onClick={() => blocker().proceed()}>
            Leave
          </button>
        </div>
      </Show>
    </main>
  )
}
