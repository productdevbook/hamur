import { Link } from "@hamur/adapter-react"

export function FrontNav() {
  return (
    <nav>
      <Link to="/pricing">Pricing</Link>
      <Link external to="/docs/">
        Docs
      </Link>
    </nav>
  )
}

export function DocsNav() {
  return (
    <nav>
      <Link to="/guide">Guide</Link>
      <a href="/" rel="external">
        Home
      </a>
    </nav>
  )
}
