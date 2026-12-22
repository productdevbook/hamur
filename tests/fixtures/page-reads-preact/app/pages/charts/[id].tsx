import { param, read, useData } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const meta = { ssr: "data-only", layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Chart() {
  const { post } = useData(reads)
  return (
    <main>
      <h1>{`Chart of ${post.title}`}</h1>
    </main>
  )
}
