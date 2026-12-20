import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>Navigate state target</h1>
      <p>{`State from: ${route.state.from ?? "none"}`}</p>
    </main>
  )
})
