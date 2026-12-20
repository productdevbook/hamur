import { Link, useAsyncData } from "@hamur/adapter-react"
import type { NavigationItem } from "@hamur/content/query"
import { ContentRenderer, useContentPage } from "@hamur/content/react"
import { getNavigation } from "#server"

function Sidebar({ items }: { items: NavigationItem[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item.path}>
          <Link to={item.path}>{item.title}</Link>
          {item.children?.length ? <Sidebar items={item.children} /> : null}
        </li>
      ))}
    </ul>
  )
}

export default function Page() {
  const { data: navigation = [] } = useAsyncData(getNavigation)
  const page = useContentPage("docs")
  return (
    <div style={{ display: "flex", gap: "2rem" }}>
      <nav>
        <Sidebar items={navigation} />
      </nav>
      <main>
        <ContentRenderer value={page} />
      </main>
    </div>
  )
}
