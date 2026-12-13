import { component$, useSignal } from "@qwik.dev/core"
import { useHead, useRoute } from "@hamur/adapter-qwik"

export default component$(() => {
  const count = useSignal(0)
  const route = useRoute()
  useHead({ title: "Home" })
  return (
    <main>
      <h1>qwik-basic</h1>
      <p>Route: {route.path}</p>
      <button type="button" onClick$={() => count.value++}>
        Count {count.value}
      </button>
    </main>
  )
})
