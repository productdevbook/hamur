import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ text: string }>("/api/await")
  return (
    <main>
      <h1>{fetched.data?.text ?? "Waiting"}</h1>
    </main>
  )
})
