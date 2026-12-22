import { Link, param, read, useData, useHead, useRoute } from "@hamur/adapter-solid"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default function Post() {
  const route = useRoute()
  const data = useData(reads)
  useHead(() => ({ title: data().post.title }))
  return (
    <main>
      <h1>{data().post.title}</h1>
      <p>Slug: {route().params.slug}</p>
      <p>Loaded at {data().post.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
