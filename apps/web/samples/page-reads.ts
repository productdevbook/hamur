import { param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: param("slug") }) }

const escape = (value: unknown) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`)

export default function Post(): string {
  const { post } = useData(reads)
  return `<h1>${escape(post.title)}</h1>`
}
