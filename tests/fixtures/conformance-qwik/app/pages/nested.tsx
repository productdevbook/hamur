import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData()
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
