import { component$ } from "@qwik.dev/core"
import { param, read, useData } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>{data.value.post.title}</h1>
    </main>
  )
})
