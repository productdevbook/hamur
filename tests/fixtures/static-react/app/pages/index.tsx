import { Link, useData } from "@hamur/adapter-react"

export default function Home() {
  const { greeting } = useData<{ greeting: string }>()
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
