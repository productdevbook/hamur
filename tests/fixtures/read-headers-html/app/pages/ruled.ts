import { read, useData } from "@hamur/adapter-html"
import { hideMe, listPosts } from "#server"

export const meta = { layout: "me" }

export const reads = { mine: read(hideMe), posts: read(listPosts) }

export default function Ruled(): string {
  return `<main><p>${useData(reads).mine.user}</p></main>`
}
