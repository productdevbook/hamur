import { Link } from "@hamur/adapter-react"
import type { LinkProps } from "@hamur/adapter-react"

const external: LinkProps = { to: "/pricing", prefetchOn: "visibility", className: "nav" }

export default function Nav() {
  return (
    <nav>
      <Link to="/">Home</Link>
      <Link to="/blog" replace prefetch={false}>
        Blog
      </Link>
      <Link {...external}>Pricing</Link>
    </nav>
  )
}
