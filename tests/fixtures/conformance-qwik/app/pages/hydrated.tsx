import { component$ } from "@qwik.dev/core"
import { useHydrated } from "@hamur/adapter-qwik"

export default component$(() => {
  const hydrated = useHydrated()
  return (
    <main>
      <h1>Hydrated</h1>
      <button disabled={!hydrated.value}>Ready</button>
    </main>
  )
})
