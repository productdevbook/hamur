import { component$ } from "@qwik.dev/core"
import { useLayout, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  const layout = useLayout()
  return (
    <main>
      <h1>Home page</h1>
      <p id="route">Route: {route.path}</p>
      <p id="layout">Layout: {String(layout.value.name)}</p>
    </main>
  )
})
