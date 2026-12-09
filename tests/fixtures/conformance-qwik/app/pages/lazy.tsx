import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ v: string }>("/api/slow", { lazy: true })
  return (
    <main>
      <p>{`Lazy: ${fetched.status} ${fetched.data?.v ?? "none"}`}</p>
    </main>
  )
})
