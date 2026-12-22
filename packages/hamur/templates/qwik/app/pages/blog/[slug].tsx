import { component$ } from "@qwik.dev/core"
import { Link, param, read, useData, useHead, useRoute } from "@hamur/adapter-qwik"
import { getPost } from "#server"

export const reads = { post: read(getPost, { slug: param("slug") }) }

export default component$(() => {
  const route = useRoute()
  const data = useData(reads)
  useHead(() => ({ title: data.value.post.title }))
  return (
    <main>
      <h1>{data.value.post.title}</h1>
      <p>Slug: {route.params.slug}</p>
      <p>Loaded at {data.value.post.loadedAt}</p>
      <Link to="/">Home</Link>
    </main>
  )
})
