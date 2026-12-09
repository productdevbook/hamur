import { component$ } from "@qwik.dev/core"
import { useFetch, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ script: [{ innerHTML: "window.marker=1" }] })
  const fetched = useFetch<{ value: string }>("/api/async")
  return (
    <main>
      <h1>{`Async: ${fetched.data?.value ?? "loading"}`}</h1>
    </main>
  )
})
