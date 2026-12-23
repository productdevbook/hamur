import { param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"

export const meta = { layout: false }

export const reads = { post: read(getPost, { id: param("id") }) }

export default function Picture(): string {
  return `<main><h1>${useData(reads).post.title}</h1></main>`
}
