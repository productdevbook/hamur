import { Link, param, read, useData, type HtmlProps } from "@hamur/adapter-html"
import { getSection, getVisit } from "#server"

export const reads = {
  post: read(getSection, { id: param("id") }),
  visit: read(getVisit),
}

export default function SectionLayout({ children }: HtmlProps): string {
  const { post, visit } = useData(reads)
  return `<div><header>Layout: ${post.name}, visit ${visit.run}</header><p>Clicks: 0 in ${post.name}</p><button type="button">Add</button><nav>${Link({ to: "/", children: "Home" })}</nav>${children}</div>`
}
