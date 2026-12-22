import { component$ } from "@qwik.dev/core"
import { param, read, useData } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export const meta = { ssr: "data-only", layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default component$(() => {
  const data = useData(reads)
  return (
    <main>
      <h1>{`Chart of ${data.value.post.title}`}</h1>
    </main>
  )
})
