import { read, useData, useResponseHeader } from "@hamur/adapter-html"
import { hideMe, listPosts } from "#server"

export const meta = { layout: "me" }

export const reads = { mine: read(hideMe), posts: read(listPosts) }

export default function Hidden(): string {
  useResponseHeader("cache-control").value = "public, max-age=60"
  return `<main><p>${useData(reads).mine.user}</p></main>`
}
