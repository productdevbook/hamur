import { component$ } from "@qwik.dev/core"
import { isServer } from "@qwik.dev/core/build"
import { useFetch, useState } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<number>("/api/n")
  const k48 = useState("k48", () => (isServer ? "from-build" : "from-client"))
  return (
    <main>
      <p>{`Fetch: ${fetched.data ?? "none"}`}</p>
      <p>{`State: ${k48.value}`}</p>
    </main>
  )
})
