import { component$ } from "@qwik.dev/core"
import { Link, useData, read } from "@hamur/adapter-qwik"
import { k78Go } from "#server"

export const reads = { user: read(k78Go) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>K78 load redirect page</h1>
      <p>{`Data: ${JSON.stringify(data.value)}`}</p>
      <p>
        <Link to="/k78">K78 hub</Link>
      </p>
    </main>
  )
})
