import { component$ } from "@qwik.dev/core"
import { useRouter } from "@hamur/adapter-qwik"

export default component$(() => {
  const router = useRouter()
  return (
    <main>
      <h1>K65 search</h1>
      <input id="k65-q" onInput$={(_, input) => router.navigate(`/k65-search?q=${input.value}`, { replace: true })} />
    </main>
  )
})
