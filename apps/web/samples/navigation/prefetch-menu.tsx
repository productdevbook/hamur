import { Link } from "@hamur/adapter-react"

export default function Menu() {
  return (
    <nav>
      <Link to="/blog">Prefetched on hover</Link>
      <Link to="/docs" prefetchOn="visibility">
        Prefetched when you can see it
      </Link>
      <Link to="/report" prefetch={false}>
        Never prefetched
      </Link>
    </nav>
  )
}
