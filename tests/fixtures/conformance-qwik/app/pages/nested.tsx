import { component$, useComputed$ } from "@qwik.dev/core"
import { Link, Outlet, useMatches } from "@hamur/adapter-qwik"

export default component$(() => {
  const matches = useMatches()
  const data = useComputed$(() => matches.value.find((match) => match.name === "nested")?.data ?? null)
  return (
    <section>
      <h1>Parent</h1>
      <p>{`Parent data: ${JSON.stringify(data.value)}`}</p>
      <p>
        <Link to="/nested/child">Child</Link>
      </p>
      <p>
        <Link to="/nested">Parent</Link>
      </p>
      <Outlet />
    </section>
  )
})
