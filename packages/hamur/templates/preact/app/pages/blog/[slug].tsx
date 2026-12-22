import { Link, param, read, useData, useHead, useRoute } from "@hamur/adapter-preact"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default function Post() {
  const { params } = useRoute()
  const { post } = useData(reads)
  useHead({ title: post.title })
  return (
    <main>
      <h1>{post.title}</h1>
      <p>Slug: {params.slug}</p>
      <p>Loaded at {post.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
