import { param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"

export const meta = { ssr: "data-only", layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Chart(): string {
  return `<main><h1>Chart of ${useData(reads).post.title}</h1></main>`
}
