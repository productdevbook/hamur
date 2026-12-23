import { component$ } from "@qwik.dev/core"
import { Link, Outlet, read, useData } from "@hamur/adapter-qwik"
import { k77Read } from "#server"

export const reads = { value: read(k77Read, { from: "k77" }) }

export default component$(() => {
  const data = useData(reads)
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
