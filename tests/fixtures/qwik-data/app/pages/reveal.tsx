import { component$, useSignal } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

const Revealed = component$(() => {
  const answer = useFetch<{ text: string }>("/api/reveal")
  return <p id="revealed">Revealed: {answer.data?.text ?? answer.status}</p>
})

export default component$(() => {
  const shown = useSignal(false)
  return (
    <main>
      <h1>Reveal page</h1>
      <button type="button" id="reveal" onClick$={() => (shown.value = true)}>
        Reveal
      </button>
      {shown.value && <Revealed />}
    </main>
  )
})
