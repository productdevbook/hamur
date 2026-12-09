import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ ok: boolean }>("/api/k37")
  return (
    <main>
      <h1>{`OK: ${fetched.data?.ok ?? "loading"}`}</h1>
    </main>
  )
})
