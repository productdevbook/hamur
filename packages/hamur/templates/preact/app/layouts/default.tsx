import type { ComponentChildren } from "preact"
import { Link } from "@hamur/adapter-preact"

export default function DefaultLayout({ children }: { children?: ComponentChildren }) {
  return (
    <div>
      <header>
        <nav>
          <Link to="/">Home</Link> <Link to="/about">About</Link> <Link to="/blog/hello">Blog</Link>
        </nav>
      </header>
      {children}
    </div>
  )
}
