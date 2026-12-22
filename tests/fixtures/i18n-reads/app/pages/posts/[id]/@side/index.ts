import { param, read, useData } from "@hamur/adapter-html"
import { getPost } from "#server"

export const reads = { post: read(getPost, { id: "side", locale: param("locale") }) }

export default function PostSide(): string {
  return `<p>${useData(reads).post.title}</p>`
}
