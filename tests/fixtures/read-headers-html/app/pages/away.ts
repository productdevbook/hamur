import { read, useData } from "@hamur/adapter-html"
import { getAway, listPosts } from "#server"

export const meta = { layout: "me" }

export const reads = { away: read(getAway), posts: read(listPosts) }

export default function Away(): string {
  return `<main><p>${useData(reads).away}</p></main>`
}
