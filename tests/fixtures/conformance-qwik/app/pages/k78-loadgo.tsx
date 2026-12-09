import { component$ } from "@qwik.dev/core"
import { Link, useData } from "@hamur/adapter-qwik"

export default component$(() => {
  const data = useData()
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
