import { component$ } from "@qwik.dev/core"
import { Link, useFetch, useHead } from "@hamur/adapter-qwik"

export default component$(() => {
  useHead({ meta: [{ name: "k32" }] })
  const fetched = useFetch<{ hello: string }>("/api/hello")
  return (
    <main>
      <h1>Head leak</h1>
      <p>{`Hello: ${fetched.data?.hello ?? "loading"}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
})
