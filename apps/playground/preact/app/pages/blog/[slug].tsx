import { Link, useData, useRoute, param, read } from "@hamur/adapter-preact"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const { params, path } = useRoute()
  const { post } = useData(reads)
  return (
    <main>
      <h1>Post {params.slug}</h1>
      <p>Route: {path}</p>
      <p>
        Data: {post.title} at {post.at}
      </p>
      <nav>
        <Link to="/">Home</Link> <Link to="/blog/hello">hello</Link> <Link to="/blog/world">world</Link>
      </nav>
    </main>
  )
}
