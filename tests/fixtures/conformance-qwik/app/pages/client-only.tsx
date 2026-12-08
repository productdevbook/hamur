import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<number>("/api/n", { server: false })
  return (
    <main>
      <p>{`ClientOnly: ${fetched.status} ${fetched.data ?? "none"}`}</p>
    </main>
  )
})
