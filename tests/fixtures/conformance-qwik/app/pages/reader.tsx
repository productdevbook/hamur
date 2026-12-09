import { component$, useSignal } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const show = useSignal(true)
  const fetched = useFetch<number>("/api/n")
  return (
    <main>
      <button type="button" onClick$={() => (show.value = !show.value)}>
        Toggle
      </button>
      {show.value ? <p>{`Reader: ${fetched.data ?? "none"}`}</p> : null}
    </main>
  )
})
