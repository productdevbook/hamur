import { Link, param, read, searchParam, useData } from "@hamur/adapter-html"
import { getPost } from "#server"

export const meta = { layout: "section" }

export const reads = { post: read(getPost, { id: param("id"), view: searchParam("view") }) }

const LINKS = [
  ["/articles/two", "Next"],
  ["/articles/two?view=full", "Full"],
  ["/articles/gone", "Gone"],
  ["/articles/away", "Away"],
] as const

export default function Article(): string {
  const { post } = useData(reads)
  const links = LINKS.map(([to, children]) => Link({ to, children })).join("")
  return `<main><h1>${post.title}</h1><p>View: ${post.view}</p>${links}</main>`
}
