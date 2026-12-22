import { Link, useData, useRoute, param, read } from "@hamur/adapter-solid"
import { loadBlogSlug } from "#server"

export const reads = { post: read(loadBlogSlug, { slug: param("slug") }) }

export default function Post() {
  const route = useRoute()
  const data = useData(reads)
  return (
    <main>
      <h1>Post {route().params.slug}</h1>
      <p>Route: {route().path}</p>
      <p>
        Data: {data().post.title} at {data().post.at}
      </p>
      <nav>
        <Link to="/">Home</Link>
      </nav>
    </main>
  )
}
