import { Link, useData } from "@hamur/adapter-preact"

export default function Docs() {
  const { pages } = useData<{ pages: Array<{ title: string; path: string }> }>()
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
