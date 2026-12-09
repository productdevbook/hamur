import { component$ } from "@qwik.dev/core"
import { useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const route = useRoute()
  return (
    <main>
      <h1>K63 integer item</h1>
      <p>{`K63 id: ${String(route.params.id)}`}</p>
    </main>
  )
})
