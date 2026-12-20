import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-solid"
import { getPost } from "#server"

export default function Post() {
  const route = useRoute()
  const { data } = useAsyncData(getPost, () => ({ slug: String(route().params.slug) }))
  useHead(() => ({ title: data()?.title ?? "Post" }))
  return (
    <main>
      <h1>{data()?.title}</h1>
      <p>Slug: {route().params.slug}</p>
      <p>Loaded at {data()?.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
