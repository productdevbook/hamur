import { component$ } from "@qwik.dev/core"
import { useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ cookie: string | null }>("/api/whoami")
  return (
    <main>
      <h1>{`Cookie: ${fetched.data?.cookie ?? "none"}`}</h1>
    </main>
  )
})
