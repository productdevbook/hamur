import { component$ } from "@qwik.dev/core"
import { Link, Outlet, useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData()
  return (
    <main>
      <h1>K77</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
      <p>
        <Link to="/k77/child">K77 child</Link>
      </p>
      <p>
        <Link to="/k77/other">K77 other</Link>
      </p>
      <Outlet />
    </main>
  )
})
