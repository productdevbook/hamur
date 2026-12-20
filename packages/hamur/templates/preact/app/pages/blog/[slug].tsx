import { Link, useAsyncData, useHead, useRoute } from "@hamur/adapter-preact"
import { getPost } from "#server"

export default function Post() {
  const { params } = useRoute()
  const { data } = useAsyncData(getPost, () => ({ slug: String(params.slug) }))
  useHead({ title: data?.title ?? "Post" })
  return (
    <main>
      <h1>{data?.title}</h1>
      <p>Slug: {params.slug}</p>
      <p>Loaded at {data?.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
}
