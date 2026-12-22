import { Link, param, read, useData } from "@hamur/adapter-html"
import { getPost } from "../../lib/posts.ts"

export const reads = { post: read(getPost, { id: param("id") }) }

export default function PostPage(): string {
  const { post } = useData(reads)
  return `<h1>${post.title}</h1>${Link({ to: "/posts/2", children: "Second" })}${Link({ to: "/posts/gone", prefetch: false, children: "Gone" })}`
}
