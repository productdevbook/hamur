import { Link } from "../index.ts"

const removed = { href: "/ignored", noPrefetch: true } as object

export default function LinkOptions() {
  return (
    <>
      <Link to="/a" external>
        E
      </Link>
      <Link to="https://x.dev">X</Link>
      <Link to="/b" target="_blank">
        B
      </Link>
      <Link to="/c" target="_blank" rel="nofollow">
        C
      </Link>
      <Link to="https://x.dev/n" noRel>
        N
      </Link>
      <Link to="/h">H</Link>
      <Link to="/t" {...removed}>
        T
      </Link>
      <Link to="/p" prefetchedClass="ready" scroll={false}>
        P
      </Link>
      <Link to="/q" scroll>
        Q
      </Link>
    </>
  )
}
