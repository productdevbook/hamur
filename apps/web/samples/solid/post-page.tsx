import { param, read, useData } from "@hamur/adapter-solid"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Post() {
  const data = useData(reads)
  return <h1>{data().post.title}</h1>
}
