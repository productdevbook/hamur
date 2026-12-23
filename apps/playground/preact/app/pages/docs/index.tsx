import { Link, useData, read } from "@hamur/adapter-preact"
import { queryCollection } from "@hamur/content/query"

const listDocs = () => queryCollection<{ title: string; path: string }>("docs").select("title", "path").all()

export const reads = { pages: read(listDocs) }

export default function Docs() {
  const { pages } = useData(reads)
  return (
    <main>
      <h1>Content</h1>
      <ul>
        {pages.map((page) => (
          <li key={page.path}>
            <Link to={page.path}>{page.title}</Link>
          </li>
        ))}
      </ul>
    </main>
  )
}
