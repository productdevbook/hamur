import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>About page</h1>
      <p id="route">Route: {route.path}</p>
    </main>
  )
})
