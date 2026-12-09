import { component$ } from "@qwik.dev/core"
import { Link, useFetch } from "@hamur/adapter-qwik"

export default component$(() => {
  const fetched = useFetch<{ calls: number }>("/api/count")
  return (
    <main>
      <h1>Calls</h1>
      <p>{`Calls: ${fetched.data?.calls ?? "loading"}`}</p>
      <p>{`Status: ${fetched.status}`}</p>
      <Link to="/about">About</Link>
    </main>
  )
})
