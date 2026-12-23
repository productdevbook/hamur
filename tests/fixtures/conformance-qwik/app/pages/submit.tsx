import { $, component$ } from "@qwik.dev/core"
import { useAction } from "@hamur/adapter-qwik"
import { saveSubmit } from "#server"

export default component$(() => {
  const save = useAction($(saveSubmit))
  return (
    <main>
      <h1>Submit</h1>
      <button type="button" onClick$={() => save.run({ title: "json" })}>
        Submit JSON
      </button>
      <p>{`Saved: ${save.state?.saved ?? "none"}`}</p>
    </main>
  )
})
