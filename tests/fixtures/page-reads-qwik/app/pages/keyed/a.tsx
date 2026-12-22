import { component$ } from "@qwik.dev/core"
import { Link, read, searchParam, useData } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export const meta = { layout: false, key: "keyed" }

export const reads = { post: read(getPost, { id: "keyed", view: searchParam("view") }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>Keyed</h1>
      <p>{`View: ${data.value.post.view}`}</p>
      <Link to="/keyed/b?view=second">Other page</Link>
    </main>
  )
})
