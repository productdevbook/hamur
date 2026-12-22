import { useData } from "@hamur/adapter-react"
import { param, read, type PageMeta } from "hamur/app"
import { getPost, listPostParams } from "#server"

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listPostParams
export const reads = { post: read(getPost, { id: param("id") }) }

export default function Article() {
  const { post } = useData(reads)
  return <h1>{post.title}</h1>
}
