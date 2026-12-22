import { Link, useData, read } from "@hamur/adapter-html"
import { queryCollection } from "@hamur/content/query"

const listDocs = () => queryCollection<{ title: string; path: string }>("docs").select("title", "path").all()

export const reads = { pages: read(listDocs) }

export default function Docs(): string {
  const { pages } = useData(reads)
  return `<main>
  <h1>Content</h1>
  <ul>${pages.map((page) => `<li>${Link({ to: page.path, children: page.title })}</li>`).join("")}</ul>
</main>`
}
