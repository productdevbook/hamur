import { param, read, useData } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post() {
  const { post } = useData(reads)
  return <h1>{post.title}</h1>
}
