import type { ReactNode } from "react"
import { Link } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  return (
    <div>
      <header>
        <nav>
          <Link to="/">{"{{name}}"}</Link> <a href="/rss.xml">RSS</a>
        </nav>
      </header>
      {children}
    </div>
  )
}
