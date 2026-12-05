import { Link } from "@hamur/adapter-react"

export default function Menu() {
  return (
    <nav>
      <Link to="/blog">Prefetched when you can see it, with its data on hover</Link>
      <Link to="/docs" prefetchOn="interaction">
        Prefetched on hover only
      </Link>
      <Link to="/report" prefetch={false}>
        Never prefetched
      </Link>
    </nav>
  )
}
