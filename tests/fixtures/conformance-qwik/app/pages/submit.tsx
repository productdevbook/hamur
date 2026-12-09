import { component$, useSignal } from "@qwik.dev/core"
import { saveSubmit } from "#server"

export default component$(() => {
  const saved = useSignal<string>()
  return (
    <main>
      <h1>Submit</h1>
      <button type="button" onClick$={async () => (saved.value = (await saveSubmit({ title: "json" })).saved)}>
        Submit JSON
      </button>
      <p>{`Saved: ${saved.value ?? "none"}`}</p>
    </main>
  )
})
