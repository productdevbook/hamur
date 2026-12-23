import { Link, useData, read } from "@hamur/adapter-react"
import { loadIndex } from "#server"

export const reads = { index: read(loadIndex) }

export default function Home() {
  const {
    index: { greeting },
  } = useData(reads)
  return (
    <main>
      <h1>{greeting}</h1>
      <Link to="/about">About</Link>
      <a href="/old">Old</a>
      <Link to="/blog/hello?ref=home#top">Hello post</Link>
      <a href="blog/second">Second post</a>
      <a href="https://example.com/elsewhere">Elsewhere</a>
      <a href="/_hamur/manifest">Internal</a>
    </main>
  )
}
