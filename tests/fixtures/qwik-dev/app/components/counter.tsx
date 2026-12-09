import { component$, useSignal } from "@qwik.dev/core"
import { note } from "#app/utils/note.ts"

export const Counter = component$(() => {
  const count = useSignal(0)
  return (
    <section>
      <p>counter v1</p>
      <p>{note}</p>
      <button type="button" id="count" onClick$={() => count.value++}>
        Count: {count.value}
      </button>
    </section>
  )
})
