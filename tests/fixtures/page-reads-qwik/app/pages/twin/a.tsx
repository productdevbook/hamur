import { component$ } from "@qwik.dev/core"
import { Link, read, useData } from "@hamur/adapter-qwik"
import { getVisit } from "#server"

export const meta = { layout: false }

export const reads = { visit: read(getVisit) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Twin</h1>
      <p>{`Visit ${data.value.visit.run} of the twin`}</p>
      <Link to="/twin/b">Other twin</Link>
    </main>
  )
})
