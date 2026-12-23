import { param, read, useData } from "@hamur/adapter-solid"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Picture() {
  const data = useData(reads)
  return (
    <main>
      <h1>{data().post.title}</h1>
    </main>
  )
}
