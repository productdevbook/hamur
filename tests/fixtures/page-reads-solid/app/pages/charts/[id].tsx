import { param, read, useData } from "@hamur/adapter-solid"
import { getPost } from "#server"

export const meta = { ssr: "data-only", layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Chart() {
  const data = useData(reads)
  return (
    <main>
      <h1>{`Chart of ${data().post.title}`}</h1>
    </main>
  )
}
