import { Link } from "@hamur/adapter-react"

export default function DocsHome() {
  return (
    <main>
      <h1>Docs zone</h1>
      <Link to="/guide">Guide</Link>
      <a href="/" rel="external">
        Home
      </a>
    </main>
  )
}
