import { read, useData } from "@hamur/adapter-html"
import { listPosts } from "#server"

export const meta = { layout: "me" }

export const reads = { posts: read(listPosts) }

export default function Posts(): string {
  return `<main><p>${useData(reads).posts.join()}</p></main>`
}
