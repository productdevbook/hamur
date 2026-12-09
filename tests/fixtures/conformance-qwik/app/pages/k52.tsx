import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ k52: string }>("/api/k52")
  return (
    <main>
      <h1>K52</h1>
      <p>{`K52 data: ${fetched.data?.k52 ?? "loading"}`}</p>
    </main>
  )
})
