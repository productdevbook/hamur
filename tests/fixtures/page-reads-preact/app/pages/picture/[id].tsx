import { param, read, useData } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Picture() {
  const { post } = useData(reads)
  return (
    <main>
      <h1>{post.title}</h1>
    </main>
  )
}
