import { Link, useRouter } from "@hamur/adapter-react"

export default function Triggers() {
  const router = useRouter()
  return (
    <nav>
      <Link to="/a">In view, hover, focus or tap (default)</Link>
      <Link to="/b" prefetchOn="interaction" prefetchDelay={150}>
        Hover, after 150 ms
      </Link>
      <Link to="/c" prefetchOn="visibility">
        In view
      </Link>
      <Link to="/d" prefetchOn="tap">
        Pointer down
      </Link>
      <Link to="/e" prefetchOn="render">
        As soon as it is in the page
      </Link>
      <Link to="/f" prefetchOn={{ visibility: true, interaction: true }}>
        In view and hover
      </Link>
      <Link to="/g" prefetch={false}>
        Never
      </Link>
      <button type="button" onClick={() => void router.prefetch("/h", { data: false })}>
        Chunks of /h only
      </button>
      <a href="/i" data-hamur-prefetch="visible">
        A plain anchor
      </a>
    </nav>
  )
}
