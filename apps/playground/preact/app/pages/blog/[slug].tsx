import { Link, useData, useRoute } from "@hamur/adapter-preact"

export default function Post() {
  const { params, path } = useRoute()
  const data = useData<{ title: string; at: number }>()
  return (
    <main>
      <h1>Post {params.slug}</h1>
      <p>Route: {path}</p>
      <p>
        Data: {data.title} at {data.at}
      </p>
      <nav>
        <Link to="/">Home</Link> <Link to="/blog/hello">hello</Link> <Link to="/blog/world">world</Link>
      </nav>
    </main>
  )
}
