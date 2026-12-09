import type { ReactNode } from "react"
import { Link, useHead } from "@hamur/adapter-react"

export default function DefaultLayout({ children }: { children?: ReactNode }) {
  useHead({ htmlAttrs: { lang: "en" } })
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/notes">Notes</Link>{" "}
          <Link to="/blog/hello">Blog</Link>
        </nav>
      </header>
      {children}
    </div>
  )
}
