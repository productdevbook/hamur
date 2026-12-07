import { $, component$ } from "@qwik.dev/core"
import { useAsyncData } from "@hamur/adapter-qwik"

export default component$(() => {
  const note = useAsyncData(
    "note",
    $(async () => "loaded note"),
    { immediate: false },
  )
  return (
    <main>
      <h1>Note page</h1>
      <p id="note">Note: {note.data ?? note.status}</p>
      <button type="button" id="load-note" onClick$={() => note.refresh()}>
        Load note
      </button>
    </main>
  )
})
