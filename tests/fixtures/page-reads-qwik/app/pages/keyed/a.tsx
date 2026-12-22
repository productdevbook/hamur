import { component$ } from "@qwik.dev/core"
import { Link, read, useData } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export const meta = { layout: false, key: "keyed" }

export const reads = { visit: read(getVisit) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Keyed</h1>
      <p>{`Visit ${data.value.visit.run} of the first page`}</p>
      <Link to="/keyed/b">Other page</Link>
    </main>
  )
})
